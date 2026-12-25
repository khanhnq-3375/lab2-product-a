insert into public.roles (code, label, sort) values
  ('ROLE-INTAKE', 'ロット受付', 1),
  ('ROLE-JUDGE', '目視評価', 2),
  ('ROLE-TRADE', '取引', 3),
  ('ROLE-DELIVERY', '引渡し', 4),
  ('ROLE-SETTLEMENT', '照合・締め', 5),
  ('APPROVER', '承認者', 6),
  ('AUDITOR', '内部監査', 7),
  ('ROLE-SYS-ADMIN', 'システム管理', 8);

-- Clears every demo record. Only the seed script calls it, with the service role key.
-- Runs as the table owner because restarting identity needs ownership of the sequences.
create function public.reset_demo() returns void
language sql security definer set search_path = '' as $$
  truncate public.login_attempts, public.code_counters, public.audit_logs, public.lot_movements,
    public.trade_adjustments, public.correction_requests, public.deliveries, public.trades,
    public.lot_evaluations, public.lots, public.items, public.qualifications, public.participants,
    public.business_days, public.profile_roles, public.profiles restart identity;
$$;
revoke all on function public.reset_demo() from public, anon, authenticated;
grant execute on function public.reset_demo() to service_role;
