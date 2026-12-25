create table public.roles (
  code text primary key,
  label text not null,
  sort int not null
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  display_name text not null,
  status text not null default 'active' check (status in ('active', 'suspended')),
  created_at timestamptz not null default now()
);

create table public.profile_roles (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  role_code text not null references public.roles (code),
  primary key (profile_id, role_code)
);

create table public.login_attempts (
  id bigint generated always as identity primary key,
  email text not null,
  succeeded boolean not null,
  attempted_at timestamptz not null default now()
);
create index on public.login_attempts (email, attempted_at desc);

create table public.business_days (
  business_date date primary key,
  status text not null check (status in ('scheduled', 'open', 'closed')),
  closed_at timestamptz,
  closed_by uuid references public.profiles (id)
);
create unique index one_open_business_day on public.business_days ((true)) where status = 'open';

create table public.code_counters (
  prefix text not null,
  business_date date not null,
  last_no int not null,
  primary key (prefix, business_date)
);

create table public.participants (
  id bigint generated always as identity primary key,
  code text not null unique,
  name text not null,
  kind text not null check (kind in ('卸売業者', '仲卸', '売買参加者', '買出人')),
  contact text not null default '',
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, kind)
);

create table public.qualifications (
  id bigint generated always as identity primary key,
  participant_id bigint not null,
  participant_kind text not null,
  basis text not null,
  reference_no text not null default '',
  valid_from date not null,
  valid_to date not null,
  status text not null default '有効' check (status in ('有効', '一時停止', '失効', '再審査')),
  updated_at timestamptz not null default now(),
  foreign key (participant_id, participant_kind) references public.participants (id, kind) on update cascade,
  unique (participant_id),
  check (valid_to >= valid_from),
  constraint basis_matches_kind check (
    (participant_kind, basis) in (
      ('卸売業者', '市場登録'),
      ('仲卸', '許可'),
      ('売買参加者', '承認'),
      ('買出人', '取引地点登録')
    )
  )
);

create table public.items (
  code text primary key,
  name text not null,
  unit text not null,
  active boolean not null default true
);

create table public.lots (
  id bigint generated always as identity primary key,
  code text not null unique,
  business_date date not null references public.business_days (business_date),
  shipper_name text not null,
  wholesaler_id bigint not null references public.participants (id),
  item_code text not null references public.items (code),
  initial_qty int not null check (initial_qty > 0),
  available_qty int not null,
  evidence_ref text not null,
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  constraint available_qty_in_range check (available_qty between 0 and initial_qty)
);
create index on public.lots (business_date);

create table public.lot_evaluations (
  id bigint generated always as identity primary key,
  lot_id bigint not null references public.lots (id),
  result text not null,
  comment text not null default '',
  change_reason text,
  evaluated_by uuid not null references public.profiles (id),
  evaluated_at timestamptz not null default now()
);
create index on public.lot_evaluations (lot_id, id desc);

create table public.trades (
  id bigint generated always as identity primary key,
  code text not null unique,
  kind text not null check (kind in ('相対', 'せり')),
  lot_id bigint not null references public.lots (id),
  buyer_id bigint not null references public.participants (id),
  qty int not null check (qty > 0),
  unit_price int not null check (unit_price > 0),
  amount bigint generated always as (qty::bigint * unit_price) stored,
  business_date date not null references public.business_days (business_date),
  status text not null default '確定' check (status in ('確定', '取消')),
  confirmed_by uuid not null references public.profiles (id),
  confirmed_at timestamptz not null default now(),
  seri_result_at timestamptz,
  seri_confirmer text,
  cancelled_by uuid references public.profiles (id),
  cancelled_at timestamptz,
  cancel_reason text,
  constraint seri_fields check (
    (kind = 'せり') = (seri_result_at is not null and seri_confirmer is not null)
  ),
  constraint cancel_fields check (
    (status = '取消') = (cancelled_by is not null and cancelled_at is not null and cancel_reason is not null)
  )
);
create index on public.trades (business_date);
create index on public.trades (lot_id);
create index on public.trades (buyer_id);

create table public.correction_requests (
  id bigint generated always as identity primary key,
  code text not null unique,
  trade_id bigint not null references public.trades (id),
  kind text not null check (kind in ('逆仕訳', '差額')),
  requested_qty int not null check (requested_qty >= 0),
  requested_unit_price int not null check (requested_unit_price >= 0),
  reason text not null,
  evidence_ref text not null,
  status text not null default '申請中' check (status in ('申請中', '追加情報要求', '承認', '却下')),
  requested_by uuid not null references public.profiles (id),
  requested_at timestamptz not null default now(),
  decided_by uuid references public.profiles (id),
  decided_at timestamptz,
  decision_comment text
);
create unique index one_pending_request_per_trade on public.correction_requests (trade_id)
  where status in ('申請中', '追加情報要求');

create table public.trade_adjustments (
  id bigint generated always as identity primary key,
  request_id bigint not null unique references public.correction_requests (id),
  trade_id bigint not null references public.trades (id),
  kind text not null check (kind in ('逆仕訳', '差額')),
  delta_qty int not null,
  delta_amount bigint not null,
  new_unit_price int not null,
  business_date date not null references public.business_days (business_date),
  created_at timestamptz not null default now()
);
create index on public.trade_adjustments (trade_id);

create table public.lot_movements (
  id bigint generated always as identity primary key,
  lot_id bigint not null references public.lots (id),
  kind text not null check (kind in ('受付', '売買', '取消', '訂正')),
  delta int not null,
  balance int not null check (balance >= 0),
  trade_id bigint references public.trades (id),
  actor_id uuid not null references public.profiles (id),
  created_at timestamptz not null default now()
);
create index on public.lot_movements (lot_id, id);

create table public.deliveries (
  id bigint generated always as identity primary key,
  trade_id bigint not null references public.trades (id),
  qty int not null check (qty >= 0),
  receiver_name text not null,
  business_date date not null references public.business_days (business_date),
  exception_kind text check (exception_kind in ('不足', '超過', '返却', '部分キャンセル')),
  exception_qty int check (exception_qty > 0),
  exception_reason text,
  exception_confirmed_by uuid references public.profiles (id),
  exception_confirmed_at timestamptz,
  exception_confirmed_date date,
  exception_comment text,
  recorded_by uuid not null references public.profiles (id),
  recorded_at timestamptz not null default now(),
  constraint delivery_or_exception check (
    (exception_kind is null and qty > 0 and exception_qty is null and exception_reason is null)
    or (exception_kind is not null and qty = 0 and exception_qty is not null and exception_reason is not null)
  )
);
create index on public.deliveries (trade_id);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  actor_id uuid,
  actor_name text not null,
  action text not null,
  succeeded boolean not null default true,
  entity text not null,
  entity_code text not null,
  trade_code text,
  business_date date,
  participant_code text,
  before_value jsonb,
  after_value jsonb,
  reason text
);
create index on public.audit_logs (occurred_at desc);
create index on public.audit_logs (trade_code);
create index on public.audit_logs (business_date);

create function public.reject_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'この記録は変更・削除できません: %', tg_table_name;
end $$;

create trigger audit_logs_append_only before update or delete on public.audit_logs
  for each row execute function public.reject_change();
create trigger lot_movements_append_only before update or delete on public.lot_movements
  for each row execute function public.reject_change();
create trigger trade_adjustments_append_only before update or delete on public.trade_adjustments
  for each row execute function public.reject_change();

create function public.guard_closed_day() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_date date := case when tg_op = 'DELETE' then old.business_date else new.business_date end;
begin
  if exists (
    select 1 from public.business_days
    where status = 'closed'
      and business_date in (v_date, case when tg_op = 'INSERT' then v_date else old.business_date end)
  ) then
    raise exception 'ロック済みの業務日 % は直接修正できません', v_date;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

create trigger trades_closed_day before insert or update or delete on public.trades
  for each row execute function public.guard_closed_day();
create trigger adjustments_closed_day before insert on public.trade_adjustments
  for each row execute function public.guard_closed_day();
create trigger deliveries_closed_day before insert or delete on public.deliveries
  for each row execute function public.guard_closed_day();

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;
