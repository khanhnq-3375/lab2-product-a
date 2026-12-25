create function public.has_role(p_actor uuid, variadic p_roles text[]) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1
    from public.profiles p
    join public.profile_roles r on r.profile_id = p.id
    where p.id = p_actor and p.status = 'active' and r.role_code = any (p_roles)
  );
$$;

create function public.write_audit(
  p_actor uuid, p_action text, p_entity text, p_entity_code text,
  p_before jsonb default null, p_after jsonb default null, p_reason text default null,
  p_trade_code text default null, p_business_date date default null,
  p_participant_code text default null, p_succeeded boolean default true
) returns void
language sql set search_path = '' as $$
  insert into public.audit_logs (
    actor_id, actor_name, action, succeeded, entity, entity_code, trade_code,
    business_date, participant_code, before_value, after_value, reason
  ) values (
    p_actor,
    coalesce((select display_name from public.profiles where id = p_actor), '不明'),
    p_action, p_succeeded, p_entity, p_entity_code, p_trade_code,
    p_business_date, p_participant_code, p_before, p_after, p_reason
  );
$$;

create function public.fail(p_message text) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('ok', false, 'error', p_message);
$$;

create function public.deny(p_actor uuid, p_action text, p_entity text, p_entity_code text, p_message text,
  p_trade_code text default null, p_business_date date default null, p_participant_code text default null
) returns jsonb
language plpgsql set search_path = '' as $$
begin
  perform public.write_audit(p_actor, p_action, p_entity, p_entity_code, null, null, p_message,
    p_trade_code, p_business_date, p_participant_code, false);
  return public.fail(p_message);
end $$;

create function public.is_blank(p_value text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(btrim(p_value), '') = '';
$$;

create function public.current_business_date() returns date
language sql stable set search_path = '' as $$
  select business_date from public.business_days where status = 'open';
$$;

-- Blocks while another transaction is closing the day, then returns the day that is open afterwards.
create function public.hold_open_day() returns date
language plpgsql set search_path = '' as $$
declare v_date date;
begin
  perform pg_advisory_xact_lock_shared(hashtext('business_day'));
  select business_date into v_date from public.business_days where status = 'open';
  return v_date;
end $$;

create function public.next_code(p_prefix text, p_date date) returns text
language plpgsql set search_path = '' as $$
declare v_no int;
begin
  insert into public.code_counters (prefix, business_date, last_no) values (p_prefix, p_date, 1)
  on conflict (prefix, business_date) do update set last_no = public.code_counters.last_no + 1
  returning last_no into v_no;
  return p_prefix || '-' || to_char(p_date, 'YYYYMMDD') || '-' || lpad(v_no::text, 4, '0');
end $$;

create function public.qualification_error(p_participant bigint, p_date date) returns text
language plpgsql stable set search_path = '' as $$
declare
  p public.participants;
  q public.qualifications;
begin
  select * into p from public.participants where id = p_participant;
  if not found then return '参加者が見つかりません'; end if;
  select * into q from public.qualifications where participant_id = p_participant;
  if not found then return p.name || '：参加資格が登録されていません'; end if;
  if q.status <> '有効' then
    return format('%s：%sが%sです', p.name, q.basis, q.status);
  end if;
  if p_date < q.valid_from then
    return format('%s：%sは%sから有効です', p.name, q.basis, q.valid_from);
  end if;
  if p_date > q.valid_to then
    return format('%s：%sが%sで期限切れです', p.name, q.basis, q.valid_to);
  end if;
  return null;
end $$;

create function public.create_lot(
  p_actor uuid, p_shipper text, p_wholesaler bigint, p_item text, p_qty int, p_evidence text
) returns jsonb
language plpgsql set search_path = '' as $$
declare
  v_date date;
  v_lot public.lots;
begin
  if not public.has_role(p_actor, 'ROLE-INTAKE') then
    return public.deny(p_actor, 'ロット受付', 'ロット', '-', 'ロット受付の権限がありません');
  end if;
  if public.is_blank(p_shipper) then return public.fail('荷主を入力してください'); end if;
  if public.is_blank(p_evidence) then return public.fail('受入証憑番号を入力してください'); end if;
  if p_qty is null or p_qty <= 0 then return public.fail('初期数量は1以上の整数で入力してください'); end if;
  if not exists (select 1 from public.participants where id = p_wholesaler and kind = '卸売業者') then
    return public.fail('卸売業者を選択してください');
  end if;
  if not exists (select 1 from public.items where code = p_item and active) then
    return public.fail('品目を選択してください');
  end if;
  v_date := public.hold_open_day();
  if v_date is null then return public.fail('受付中の業務日がありません'); end if;

  insert into public.lots (code, business_date, shipper_name, wholesaler_id, item_code, initial_qty, available_qty, evidence_ref, created_by)
  values (public.next_code('L', v_date), v_date, btrim(p_shipper), p_wholesaler, p_item, p_qty, p_qty, btrim(p_evidence), p_actor)
  returning * into v_lot;
  insert into public.lot_movements (lot_id, kind, delta, balance, actor_id)
  values (v_lot.id, '受付', p_qty, p_qty, p_actor);
  perform public.write_audit(p_actor, 'ロット受付', 'ロット', v_lot.code, null, to_jsonb(v_lot), null, null, v_date);
  return jsonb_build_object('ok', true, 'id', v_lot.id, 'code', v_lot.code);
end $$;

create function public.record_evaluation(
  p_actor uuid, p_lot bigint, p_result text, p_comment text, p_change_reason text
) returns jsonb
language plpgsql set search_path = '' as $$
declare
  v_lot public.lots;
  v_before public.lot_evaluations;
  v_after public.lot_evaluations;
begin
  perform public.hold_open_day();
  select * into v_lot from public.lots where id = p_lot for update;
  if not found then return public.fail('ロットが見つかりません'); end if;
  if not public.has_role(p_actor, 'ROLE-JUDGE') then
    return public.deny(p_actor, '評価登録', 'ロット', v_lot.code, '評価登録の権限がありません', null, v_lot.business_date);
  end if;
  if public.is_blank(p_result) then return public.fail('評価結果を入力してください'); end if;
  select * into v_before from public.lot_evaluations where lot_id = p_lot order by id desc limit 1;
  if v_before.id is not null and public.is_blank(p_change_reason)
    and exists (select 1 from public.trades where lot_id = p_lot) then
    return public.fail('取引に入ったロットの評価を変更するには、変更理由が必要です');
  end if;
  if v_before.id is not null and exists (
    select 1 from public.business_days where business_date = v_lot.business_date and status = 'closed'
  ) then
    return public.deny(p_actor, '評価変更', 'ロット', v_lot.code, 'ロック済みの業務日の評価は変更できません', null, v_lot.business_date);
  end if;
  insert into public.lot_evaluations (lot_id, result, comment, change_reason, evaluated_by)
  values (p_lot, btrim(p_result), coalesce(btrim(p_comment), ''), nullif(btrim(p_change_reason), ''), p_actor)
  returning * into v_after;
  perform public.write_audit(p_actor, case when v_before.id is null then '評価登録' else '評価変更' end,
    'ロット', v_lot.code,
    case when v_before.id is null then null else to_jsonb(v_before) end,
    to_jsonb(v_after), v_after.change_reason, null, v_lot.business_date);
  return jsonb_build_object('ok', true, 'id', v_after.id);
end $$;

create function public.confirm_trade(
  p_actor uuid, p_kind text, p_lot bigint, p_buyer bigint, p_qty int, p_unit_price int,
  p_seri_result_at timestamptz default null, p_seri_confirmer text default null
) returns jsonb
language plpgsql set search_path = '' as $$
declare
  v_date date;
  v_lot public.lots;
  v_buyer public.participants;
  v_trade public.trades;
  v_error text;
  v_action text := coalesce(p_kind, '') || '取引確定';
begin
  if not public.has_role(p_actor, 'ROLE-TRADE') then
    return public.deny(p_actor, v_action, '取引', '-', '取引確定の権限がありません');
  end if;
  if p_kind is null or p_kind not in ('相対', 'せり') then return public.fail('取引種別が正しくありません'); end if;
  if p_qty is null or p_qty <= 0 then return public.fail('数量は1以上の整数で入力してください'); end if;
  if p_unit_price is null or p_unit_price <= 0 then return public.fail('単価は1以上の整数で入力してください'); end if;
  if p_kind = 'せり' and (p_seri_result_at is null or public.is_blank(p_seri_confirmer)) then
    return public.fail('せりの時点と確認者を入力してください');
  end if;

  v_date := public.hold_open_day();
  if v_date is null then return public.fail('受付中の業務日がありません'); end if;
  select * into v_lot from public.lots where id = p_lot for update;
  if not found then return public.fail('ロットを選択してください'); end if;
  select * into v_buyer from public.participants where id = p_buyer;
  if not found or v_buyer.kind = '卸売業者' then return public.fail('買い手を選択してください'); end if;

  perform 1 from public.qualifications where participant_id in (p_buyer, v_lot.wholesaler_id) for share;
  v_error := case
    when not exists (select 1 from public.lot_evaluations where lot_id = p_lot) then '下見（評価）が未登録のロットです'
    when p_qty > v_lot.available_qty then format('利用可能数量が不足しています（残数 %s）', v_lot.available_qty)
  end;
  v_error := coalesce(public.qualification_error(p_buyer, v_date),
    public.qualification_error(v_lot.wholesaler_id, v_date), v_error);
  if v_error is not null then
    return public.deny(p_actor, v_action, 'ロット', v_lot.code, v_error, null, v_date, v_buyer.code);
  end if;

  update public.lots set available_qty = available_qty - p_qty where id = p_lot returning * into v_lot;
  insert into public.trades (code, kind, lot_id, buyer_id, qty, unit_price, business_date, confirmed_by, seri_result_at, seri_confirmer)
  values (public.next_code(case p_kind when '相対' then 'A' else 'S' end, v_date), p_kind, p_lot, p_buyer, p_qty, p_unit_price, v_date, p_actor,
    case when p_kind = 'せり' then p_seri_result_at end,
    case when p_kind = 'せり' then btrim(p_seri_confirmer) end)
  returning * into v_trade;
  insert into public.lot_movements (lot_id, kind, delta, balance, trade_id, actor_id)
  values (p_lot, '売買', -p_qty, v_lot.available_qty, v_trade.id, p_actor);
  perform public.write_audit(p_actor, v_action, '取引', v_trade.code, null, to_jsonb(v_trade), null, v_trade.code, v_date, v_buyer.code);
  return jsonb_build_object('ok', true, 'id', v_trade.id, 'code', v_trade.code, 'available_qty', v_lot.available_qty);
end $$;

create function public.cancel_trade(p_actor uuid, p_trade bigint, p_reason text) returns jsonb
language plpgsql set search_path = '' as $$
declare
  v_date date;
  v_before public.trades;
  v_after public.trades;
  v_lot public.lots;
  v_buyer_code text;
  v_error text;
begin
  v_date := public.hold_open_day();
  select * into v_before from public.trades where id = p_trade for update;
  if not found then return public.fail('取引が見つかりません'); end if;
  select code into v_buyer_code from public.participants where id = v_before.buyer_id;
  if public.has_role(p_actor, 'ROLE-TRADE') and public.is_blank(p_reason) then
    return public.fail('取消理由を入力してください');
  end if;
  v_error := case
    when not public.has_role(p_actor, 'ROLE-TRADE') then '取引取消の権限がありません'
    when v_before.status = '取消' then 'すでに取消済みの取引です'
    when v_before.business_date is distinct from v_date then 'ロック済みの業務日の取引です。訂正申請を行ってください'
    when exists (select 1 from public.deliveries where trade_id = p_trade) then '引渡し記録があるため取消できません。訂正申請を行ってください'
    when exists (select 1 from public.correction_requests where trade_id = p_trade and status <> '却下') then '訂正申請があるため取消できません'
  end;
  if v_error is not null then
    return public.deny(p_actor, '取引取消', '取引', v_before.code, v_error, v_before.code, v_before.business_date, v_buyer_code);
  end if;

  update public.trades set status = '取消', cancelled_by = p_actor, cancelled_at = now(), cancel_reason = btrim(p_reason)
  where id = p_trade returning * into v_after;
  update public.lots set available_qty = available_qty + v_before.qty where id = v_before.lot_id returning * into v_lot;
  insert into public.lot_movements (lot_id, kind, delta, balance, trade_id, actor_id)
  values (v_lot.id, '取消', v_before.qty, v_lot.available_qty, p_trade, p_actor);
  perform public.write_audit(p_actor, '取引取消', '取引', v_before.code, to_jsonb(v_before), to_jsonb(v_after), btrim(p_reason),
    v_before.code, v_before.business_date, v_buyer_code);
  return jsonb_build_object('ok', true, 'available_qty', v_lot.available_qty);
end $$;

create function public.effective_qty(p_trade bigint) returns int
language sql stable set search_path = '' as $$
  select case when t.status = '取消' then 0
    else t.qty + coalesce((select sum(delta_qty) from public.trade_adjustments where trade_id = t.id), 0)::int end
  from public.trades t where t.id = p_trade;
$$;

create function public.record_delivery(
  p_actor uuid, p_trade bigint, p_qty int, p_receiver text,
  p_exception_kind text default null, p_exception_reason text default null
) returns jsonb
language plpgsql set search_path = '' as $$
declare
  v_date date;
  v_trade public.trades;
  v_delivery public.deliveries;
  v_remaining int;
  v_buyer_code text;
begin
  v_date := public.hold_open_day();
  select * into v_trade from public.trades where id = p_trade for update;
  if not found then return public.fail('取引が見つかりません'); end if;
  select code into v_buyer_code from public.participants where id = v_trade.buyer_id;
  if not public.has_role(p_actor, 'ROLE-DELIVERY') then
    return public.deny(p_actor, '引渡し記録', '取引', v_trade.code, '引渡し記録の権限がありません', v_trade.code, v_trade.business_date, v_buyer_code);
  end if;
  if v_date is null then return public.fail('受付中の業務日がありません'); end if;
  if v_trade.status = '取消' then return public.fail('取消済みの取引です'); end if;
  if p_qty is null or p_qty <= 0 then return public.fail('数量は1以上の整数で入力してください'); end if;
  if public.is_blank(p_receiver) then return public.fail('確認者を入力してください'); end if;
  if p_exception_kind is not null and public.is_blank(p_exception_reason) then
    return public.fail('例外の理由を入力してください');
  end if;

  v_remaining := public.effective_qty(p_trade)
    - coalesce((select sum(qty) from public.deliveries where trade_id = p_trade), 0)::int;
  if p_exception_kind is null and p_qty > v_remaining then
    return public.deny(p_actor, '引渡し記録', '取引', v_trade.code,
      format('残数（%s）を超えています。例外「超過」として記録してください', v_remaining),
      v_trade.code, v_date, v_buyer_code);
  end if;

  insert into public.deliveries (trade_id, qty, receiver_name, business_date, exception_kind, exception_qty, exception_reason, recorded_by)
  values (p_trade, case when p_exception_kind is null then p_qty else 0 end, btrim(p_receiver), v_date,
    p_exception_kind, case when p_exception_kind is not null then p_qty end,
    case when p_exception_kind is not null then btrim(p_exception_reason) end, p_actor)
  returning * into v_delivery;
  perform public.write_audit(p_actor, case when p_exception_kind is null then '引渡し記録' else '引渡し例外記録' end,
    '取引', v_trade.code, null, to_jsonb(v_delivery), v_delivery.exception_reason, v_trade.code, v_date, v_buyer_code);
  return jsonb_build_object('ok', true, 'id', v_delivery.id,
    'remaining_qty', case when p_exception_kind is null then v_remaining - p_qty else v_remaining end);
end $$;

create function public.confirm_delivery_exception(p_actor uuid, p_delivery bigint, p_comment text) returns jsonb
language plpgsql set search_path = '' as $$
declare
  v_date date;
  v_before public.deliveries;
  v_after public.deliveries;
  v_trade public.trades;
  v_buyer_code text;
  v_error text;
begin
  v_date := public.hold_open_day();
  select * into v_before from public.deliveries where id = p_delivery for update;
  if not found or v_before.exception_kind is null then return public.fail('例外記録が見つかりません'); end if;
  select * into v_trade from public.trades where id = v_before.trade_id;
  select code into v_buyer_code from public.participants where id = v_trade.buyer_id;
  v_error := case
    when not public.has_role(p_actor, 'APPROVER') then '例外確認の権限がありません'
    when v_before.recorded_by = p_actor then '記録者本人は例外を確認できません'
    when v_before.exception_confirmed_at is not null then 'すでに確認済みです'
  end;
  if v_error is not null then
    return public.deny(p_actor, '引渡し例外確認', '取引', v_trade.code, v_error, v_trade.code, v_date, v_buyer_code);
  end if;
  if v_date is null then return public.fail('受付中の業務日がありません'); end if;
  if public.is_blank(p_comment) then return public.fail('確認コメントを入力してください'); end if;
  update public.deliveries set exception_confirmed_by = p_actor, exception_confirmed_at = now(),
    exception_confirmed_date = v_date, exception_comment = btrim(p_comment)
  where id = p_delivery returning * into v_after;
  perform public.write_audit(p_actor, '引渡し例外確認', '取引', v_trade.code, to_jsonb(v_before), to_jsonb(v_after),
    btrim(p_comment), v_trade.code, v_date, v_buyer_code);
  return jsonb_build_object('ok', true);
end $$;

create function public.close_business_day(p_actor uuid, p_date date) returns jsonb
language plpgsql set search_path = '' as $$
declare v_next date;
begin
  perform pg_advisory_xact_lock(hashtext('business_day'));
  if not public.has_role(p_actor, 'ROLE-SETTLEMENT') then
    return public.deny(p_actor, '業務日ロック', '業務日', p_date::text, '業務日ロックの権限がありません', null, p_date);
  end if;
  if not exists (select 1 from public.business_days where business_date = p_date and status = 'open') then
    return public.deny(p_actor, '業務日ロック', '業務日', p_date::text, '受付中の業務日ではありません', null, p_date);
  end if;
  update public.business_days set status = 'closed', closed_at = now(), closed_by = p_actor where business_date = p_date;
  select min(business_date) into v_next from public.business_days where status = 'scheduled' and business_date > p_date;
  v_next := coalesce(v_next, p_date + 1);
  insert into public.business_days (business_date, status) values (v_next, 'open')
  on conflict (business_date) do update set status = 'open';
  perform public.write_audit(p_actor, '業務日ロック', '業務日', p_date::text,
    jsonb_build_object('status', 'open'), jsonb_build_object('status', 'closed', 'next_business_date', v_next), null, null, p_date);
  return jsonb_build_object('ok', true, 'next_business_date', v_next);
end $$;

create function public.submit_correction(
  p_actor uuid, p_trade bigint, p_kind text, p_qty int, p_unit_price int,
  p_reason text, p_evidence text, p_request bigint default null
) returns jsonb
language plpgsql set search_path = '' as $$
declare
  v_date date;
  v_trade public.trades;
  v_before public.correction_requests;
  v_after public.correction_requests;
  v_buyer_code text;
  v_qty int := case when p_kind = '逆仕訳' then 0 else p_qty end;
  v_price int := case when p_kind = '逆仕訳' then 0 else p_unit_price end;
begin
  v_date := public.hold_open_day();
  select * into v_trade from public.trades where id = p_trade for update;
  if not found then return public.fail('取引が見つかりません'); end if;
  select code into v_buyer_code from public.participants where id = v_trade.buyer_id;
  if not public.has_role(p_actor, 'ROLE-TRADE', 'ROLE-SETTLEMENT') then
    return public.deny(p_actor, '訂正申請', '取引', v_trade.code, '訂正申請の権限がありません', v_trade.code, v_trade.business_date, v_buyer_code);
  end if;
  if v_date is null then return public.fail('受付中の業務日がありません'); end if;
  if v_trade.status = '取消' then return public.fail('取消済みの取引は訂正できません'); end if;
  if p_kind is null or p_kind not in ('逆仕訳', '差額') then return public.fail('訂正区分を選択してください'); end if;
  if p_kind = '差額' and (coalesce(p_qty, 0) <= 0 or coalesce(p_unit_price, 0) <= 0) then
    return public.fail('訂正後の数量と単価は1以上の整数で入力してください');
  end if;
  if public.is_blank(p_reason) then return public.fail('修正理由を入力してください'); end if;
  if public.is_blank(p_evidence) then return public.fail('添付証拠の番号を入力してください'); end if;

  if p_request is null then
    if exists (select 1 from public.correction_requests where trade_id = p_trade and status in ('申請中', '追加情報要求')) then
      return public.fail('この取引には処理中の訂正申請があります');
    end if;
    insert into public.correction_requests (code, trade_id, kind, requested_qty, requested_unit_price, reason, evidence_ref, requested_by)
    values (public.next_code('C', v_date), p_trade, p_kind, v_qty, v_price, btrim(p_reason), btrim(p_evidence), p_actor)
    returning * into v_after;
  else
    select * into v_before from public.correction_requests where id = p_request and trade_id = p_trade for update;
    if not found then return public.fail('訂正申請が見つかりません'); end if;
    if v_before.requested_by <> p_actor or v_before.status <> '追加情報要求' then
      return public.deny(p_actor, '訂正再申請', '訂正申請', v_before.code, '再申請できるのは、追加情報を求められた申請者本人のみです',
        v_trade.code, v_trade.business_date, v_buyer_code);
    end if;
    update public.correction_requests set kind = p_kind, requested_qty = v_qty, requested_unit_price = v_price,
      reason = btrim(p_reason), evidence_ref = btrim(p_evidence), status = '申請中'
    where id = p_request returning * into v_after;
  end if;
  perform public.write_audit(p_actor, case when p_request is null then '訂正申請' else '訂正再申請' end, '訂正申請', v_after.code,
    case when p_request is null then null else to_jsonb(v_before) end,
    to_jsonb(v_after), v_after.reason, v_trade.code, v_trade.business_date, v_buyer_code);
  return jsonb_build_object('ok', true, 'id', v_after.id, 'code', v_after.code);
end $$;

create function public.decide_correction(p_actor uuid, p_request bigint, p_decision text, p_comment text) returns jsonb
language plpgsql set search_path = '' as $$
declare
  v_date date;
  v_before public.correction_requests;
  v_after public.correction_requests;
  v_trade public.trades;
  v_lot public.lots;
  v_adjustment public.trade_adjustments;
  v_buyer_code text;
  v_action text := '訂正' || coalesce(p_decision, '');
  v_qty int;
  v_amount bigint;
  v_delta int;
  v_delivered int;
  v_error text;
begin
  v_date := public.hold_open_day();
  if p_decision is null or p_decision not in ('承認', '却下', '追加情報要求') then return public.fail('処理結果を選択してください'); end if;
  -- Locks the trade before the request, in the same order as submit_correction, to avoid a deadlock.
  select t.* into v_trade from public.trades t
    join public.correction_requests c on c.trade_id = t.id where c.id = p_request for update of t;
  if not found then return public.fail('訂正申請が見つかりません'); end if;
  select * into v_before from public.correction_requests where id = p_request for update;
  select code into v_buyer_code from public.participants where id = v_trade.buyer_id;
  v_error := case
    when not public.has_role(p_actor, 'APPROVER') then '訂正承認の権限がありません'
    when v_before.requested_by = p_actor then '申請者本人は承認・却下できません'
    when v_before.status <> '申請中' then '申請中の訂正申請ではありません'
  end;
  if v_error is not null then
    return public.deny(p_actor, v_action, '訂正申請', v_before.code, v_error, v_trade.code, v_trade.business_date, v_buyer_code);
  end if;
  if v_date is null then return public.fail('受付中の業務日がありません'); end if;
  if p_decision <> '承認' and public.is_blank(p_comment) then return public.fail('コメントを入力してください'); end if;

  if p_decision = '承認' then
    v_qty := public.effective_qty(v_trade.id);
    v_amount := v_trade.amount + coalesce((select sum(delta_amount) from public.trade_adjustments where trade_id = v_trade.id), 0);
    v_delta := v_before.requested_qty - v_qty;
    select coalesce(sum(qty), 0) into v_delivered from public.deliveries where trade_id = v_trade.id;
    select * into v_lot from public.lots where id = v_trade.lot_id for update;
    v_error := case
      when v_before.requested_qty < v_delivered then format('引渡済数量（%s）を下回る訂正は承認できません', v_delivered)
      when v_delta > v_lot.available_qty then format('利用可能数量が不足しています（残数 %s）', v_lot.available_qty)
    end;
    if v_error is not null then
      return public.deny(p_actor, v_action, '訂正申請', v_before.code, v_error, v_trade.code, v_trade.business_date, v_buyer_code);
    end if;
    insert into public.trade_adjustments (request_id, trade_id, kind, delta_qty, delta_amount, new_unit_price, business_date)
    values (p_request, v_trade.id, v_before.kind, v_delta,
      v_before.requested_qty::bigint * v_before.requested_unit_price - v_amount, v_before.requested_unit_price, v_date)
    returning * into v_adjustment;
    if v_delta <> 0 then
      update public.lots set available_qty = available_qty - v_delta where id = v_lot.id returning * into v_lot;
      insert into public.lot_movements (lot_id, kind, delta, balance, trade_id, actor_id)
      values (v_lot.id, '訂正', -v_delta, v_lot.available_qty, v_trade.id, p_actor);
    end if;
  end if;

  update public.correction_requests set status = p_decision, decided_by = p_actor, decided_at = now(),
    decision_comment = nullif(btrim(p_comment), '')
  where id = p_request returning * into v_after;
  perform public.write_audit(p_actor, v_action, '訂正申請', v_before.code, to_jsonb(v_before),
    to_jsonb(v_after) || case when v_adjustment.id is null then '{}'::jsonb else jsonb_build_object('adjustment', to_jsonb(v_adjustment)) end,
    v_after.decision_comment, v_trade.code, v_trade.business_date, v_buyer_code);
  return jsonb_build_object('ok', true);
end $$;

create function public.save_participant(
  p_actor uuid, p_id bigint, p_code text, p_name text, p_kind text, p_contact text, p_note text
) returns jsonb
language plpgsql set search_path = '' as $$
declare
  v_before public.participants;
  v_after public.participants;
begin
  if not public.has_role(p_actor, 'ROLE-SYS-ADMIN') then
    return public.deny(p_actor, '参加者保存', '参加者', coalesce(p_code, '-'), '参加者管理の権限がありません', null, null, p_code);
  end if;
  if public.is_blank(p_name) then return public.fail('名称を入力してください'); end if;
  if p_id is null then
    if public.is_blank(p_code) then return public.fail('参加者コードを入力してください'); end if;
    if p_kind is null or p_kind not in ('卸売業者', '仲卸', '売買参加者', '買出人') then return public.fail('種別を選択してください'); end if;
    insert into public.participants (code, name, kind, contact, note)
    values (btrim(p_code), btrim(p_name), p_kind, coalesce(p_contact, ''), coalesce(p_note, ''))
    on conflict (code) do nothing returning * into v_after;
    if v_after.id is null then return public.fail('この参加者コードは使用されています'); end if;
  else
    select * into v_before from public.participants where id = p_id for update;
    if not found then return public.fail('参加者が見つかりません'); end if;
    update public.participants set name = btrim(p_name), contact = coalesce(p_contact, ''), note = coalesce(p_note, ''), updated_at = now()
    where id = p_id returning * into v_after;
  end if;
  perform public.write_audit(p_actor, case when p_id is null then '参加者登録' else '参加者変更' end, '参加者', v_after.code,
    case when p_id is null then null else to_jsonb(v_before) end, to_jsonb(v_after), null, null, null, v_after.code);
  return jsonb_build_object('ok', true, 'id', v_after.id);
end $$;

create function public.save_qualification(
  p_actor uuid, p_participant bigint, p_reference text, p_from date, p_to date, p_status text, p_reason text
) returns jsonb
language plpgsql set search_path = '' as $$
declare
  p public.participants;
  v_before public.qualifications;
  v_after public.qualifications;
begin
  select * into p from public.participants where id = p_participant for update;
  if not found then return public.fail('参加者が見つかりません'); end if;
  if not public.has_role(p_actor, 'ROLE-SYS-ADMIN') then
    return public.deny(p_actor, '参加資格保存', '参加資格', p.code, '参加資格管理の権限がありません', null, null, p.code);
  end if;
  if p_from is null or p_to is null or p_to < p_from then return public.fail('発効日と失効日を正しく入力してください'); end if;
  if p_status is null or p_status not in ('有効', '一時停止', '失効', '再審査') then return public.fail('状態を選択してください'); end if;
  if public.is_blank(p_reason) then return public.fail('変更理由を入力してください'); end if;
  select * into v_before from public.qualifications where participant_id = p_participant;
  insert into public.qualifications (participant_id, participant_kind, basis, reference_no, valid_from, valid_to, status)
  values (p.id, p.kind,
    case p.kind when '卸売業者' then '市場登録' when '仲卸' then '許可' when '売買参加者' then '承認' else '取引地点登録' end,
    coalesce(btrim(p_reference), ''), p_from, p_to, p_status)
  on conflict (participant_id) do update set reference_no = excluded.reference_no, valid_from = excluded.valid_from,
    valid_to = excluded.valid_to, status = excluded.status, updated_at = now()
  returning * into v_after;
  perform public.write_audit(p_actor, case when v_before.id is null then '参加資格登録' else '参加資格変更' end, '参加資格', p.code,
    case when v_before.id is null then null else to_jsonb(v_before) end, to_jsonb(v_after), btrim(p_reason), null, null, p.code);
  return jsonb_build_object('ok', true);
end $$;

create function public.save_account(p_actor uuid, p_profile uuid, p_roles text[], p_status text, p_reason text) returns jsonb
language plpgsql set search_path = '' as $$
declare
  p public.profiles;
  v_before jsonb;
  v_roles text[];
begin
  select * into p from public.profiles where id = p_profile for update;
  if not found then return public.fail('アカウントが見つかりません'); end if;
  if not public.has_role(p_actor, 'ROLE-SYS-ADMIN') then
    return public.deny(p_actor, '権限変更', 'アカウント', p.email, 'アカウント管理の権限がありません');
  end if;
  if p_actor = p_profile then
    return public.deny(p_actor, '権限変更', 'アカウント', p.email, '自分自身の権限と状態は変更できません');
  end if;
  if p_status is null or p_status not in ('active', 'suspended') then return public.fail('状態を選択してください'); end if;
  if public.is_blank(p_reason) then return public.fail('変更理由を入力してください'); end if;
  select coalesce(array_agg(code order by sort), '{}') into v_roles from public.roles where code = any (coalesce(p_roles, '{}'));
  if cardinality(v_roles) <> cardinality(coalesce(p_roles, '{}')) then return public.fail('役割が正しくありません'); end if;
  v_before := jsonb_build_object('status', p.status, 'roles',
    (select coalesce(jsonb_agg(role_code order by role_code), '[]') from public.profile_roles where profile_id = p_profile));
  delete from public.profile_roles where profile_id = p_profile;
  insert into public.profile_roles (profile_id, role_code) select p_profile, unnest(v_roles);
  update public.profiles set status = p_status where id = p_profile;
  perform public.write_audit(p_actor, '権限変更', 'アカウント', p.email, v_before,
    jsonb_build_object('status', p_status, 'roles',
      (select coalesce(jsonb_agg(role_code order by role_code), '[]') from public.profile_roles where profile_id = p_profile)),
    btrim(p_reason));
  return jsonb_build_object('ok', true);
end $$;

create function public.login_locked(p_email text) returns boolean
language sql stable set search_path = '' as $$
  select count(*) >= 5 from public.login_attempts a
  where a.email = lower(p_email) and not a.succeeded and a.attempted_at > now() - interval '10 minutes'
    and a.attempted_at > coalesce((select max(attempted_at) from public.login_attempts where email = lower(p_email) and succeeded), '-infinity');
$$;

create function public.record_login(p_email text, p_succeeded boolean, p_reason text default null) returns void
language plpgsql set search_path = '' as $$
declare v_actor uuid;
begin
  select id into v_actor from public.profiles where email = lower(p_email);
  insert into public.login_attempts (email, succeeded) values (lower(p_email), p_succeeded);
  perform public.write_audit(v_actor, 'ログイン', 'アカウント', lower(p_email), null, null, p_reason, null, null, null, p_succeeded);
end $$;
