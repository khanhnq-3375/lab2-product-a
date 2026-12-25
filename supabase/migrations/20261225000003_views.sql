create view public.v_participants with (security_invoker = true) as
select p.id, p.code, p.name, p.kind, p.contact, p.note, p.updated_at,
  q.basis, q.reference_no, q.valid_from, q.valid_to, q.status as qualification_status,
  q.valid_to - public.current_business_date() as days_left,
  public.qualification_error(p.id, public.current_business_date()) as qualification_error
from public.participants p
left join public.qualifications q on q.participant_id = p.id;

create view public.v_trades with (security_invoker = true) as
select t.*, l.code as lot_code, l.shipper_name, i.name as item_name, i.unit,
  b.code as buyer_code, b.name as buyer_name, b.kind as buyer_kind,
  w.code as wholesaler_code, w.name as wholesaler_name,
  c.display_name as confirmed_by_name, x.display_name as cancelled_by_name,
  d.status = 'closed' as day_closed,
  e.effective_qty, t.amount + e.delta_amount as effective_amount, e.adjustment_count > 0 as corrected,
  e.delivered_qty, e.effective_qty - e.delivered_qty as remaining_qty,
  e.open_exceptions, e.last_delivery_at,
  case
    when t.status = '取消' or e.effective_qty = 0 then '対象外'
    when e.open_exceptions > 0 then '例外'
    when e.delivered_qty = 0 then '待機中'
    when e.delivered_qty < e.effective_qty then '引渡し中'
    else '完了'
  end as delivery_status
from public.trades t
join public.lots l on l.id = t.lot_id
join public.items i on i.code = l.item_code
join public.participants b on b.id = t.buyer_id
join public.participants w on w.id = l.wholesaler_id
join public.profiles c on c.id = t.confirmed_by
left join public.profiles x on x.id = t.cancelled_by
join public.business_days d on d.business_date = t.business_date
cross join lateral (
  select public.effective_qty(t.id) as effective_qty,
    coalesce((select sum(delta_amount) from public.trade_adjustments where trade_id = t.id), 0)::bigint as delta_amount,
    (select count(*) from public.trade_adjustments where trade_id = t.id)::int as adjustment_count,
    coalesce((select sum(qty) from public.deliveries where trade_id = t.id), 0)::int as delivered_qty,
    (select count(*) from public.deliveries where trade_id = t.id and exception_kind is not null and exception_confirmed_at is null)::int as open_exceptions,
    (select max(recorded_at) from public.deliveries where trade_id = t.id) as last_delivery_at
) e;

create view public.v_lots with (security_invoker = true) as
select l.*, i.name as item_name, i.unit, w.code as wholesaler_code, w.name as wholesaler_name,
  c.display_name as created_by_name, ev.result as evaluation_result, ev.evaluated_at,
  case
    when ev.id is null then '受付'
    when l.available_qty > 0 then '下見済'
    when exists (select 1 from public.v_trades t where t.lot_id = l.id and t.delivery_status in ('待機中', '引渡し中', '例外')) then '確定'
    else '引渡し完了'
  end as status
from public.lots l
join public.items i on i.code = l.item_code
join public.participants w on w.id = l.wholesaler_id
join public.profiles c on c.id = l.created_by
left join lateral (select * from public.lot_evaluations where lot_id = l.id order by id desc limit 1) ev on true;

create view public.v_corrections with (security_invoker = true) as
select c.*, t.code as trade_code, t.kind as trade_kind, t.business_date, t.qty as original_qty,
  t.unit_price as original_unit_price, t.amount as original_amount, t.effective_qty, t.effective_amount,
  t.delivered_qty, t.item_name, t.unit, t.lot_code, t.buyer_code, t.buyer_name, t.day_closed,
  r.display_name as requested_by_name, a.display_name as decided_by_name,
  j.delta_qty, j.delta_amount, j.business_date as adjustment_date
from public.correction_requests c
join public.v_trades t on t.id = c.trade_id
join public.profiles r on r.id = c.requested_by
left join public.profiles a on a.id = c.decided_by
left join public.trade_adjustments j on j.request_id = c.id;

-- As-of figures: later deliveries, confirmations and corrections never change a closed day's sheet.
create function public.reconciliation(p_date date) returns table (
  trade_id bigint, trade_code text, kind text, lot_code text, item_name text, unit text,
  buyer_code text, buyer_name text, qty int, delivered_qty int, remaining_qty int,
  open_exceptions int, amount bigint, has_difference boolean
)
language sql stable set search_path = '' as $$
  select t.id, t.code, t.kind, l.code, i.name, i.unit, b.code, b.name,
    s.qty, s.delivered, s.qty - s.delivered, s.exceptions, s.amount,
    s.qty <> s.delivered or s.exceptions > 0
  from public.trades t
  join public.lots l on l.id = t.lot_id
  join public.items i on i.code = l.item_code
  join public.participants b on b.id = t.buyer_id
  cross join lateral (
    select
      t.qty + coalesce((select sum(a.delta_qty) from public.trade_adjustments a where a.trade_id = t.id and a.business_date <= p_date), 0)::int as qty,
      t.amount + coalesce((select sum(a.delta_amount) from public.trade_adjustments a where a.trade_id = t.id and a.business_date <= p_date), 0)::bigint as amount,
      coalesce((select sum(d.qty) from public.deliveries d where d.trade_id = t.id and d.business_date <= p_date), 0)::int as delivered,
      (select count(*) from public.deliveries d where d.trade_id = t.id and d.business_date <= p_date and d.exception_kind is not null
        and (d.exception_confirmed_date is null or d.exception_confirmed_date > p_date))::int as exceptions
  ) s
  where t.business_date = p_date and t.status = '確定'
  order by t.code;
$$;

do $$
declare f regprocedure; v text;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
  for v in select viewname from pg_views where schemaname = 'public' loop
    execute format('revoke all on public.%I from anon, authenticated', v);
    execute format('grant select on public.%I to service_role', v);
  end loop;
end $$;
