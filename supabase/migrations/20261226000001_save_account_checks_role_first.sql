create or replace function public.save_account(p_actor uuid, p_profile uuid, p_roles text[], p_status text, p_reason text) returns jsonb
language plpgsql set search_path = '' as $$
declare
  p public.profiles;
  v_before jsonb;
  v_roles text[];
begin
  select * into p from public.profiles where id = p_profile for update;
  if not public.has_role(p_actor, 'ROLE-SYS-ADMIN') then
    return public.deny(p_actor, '権限変更', 'アカウント', coalesce(p.email, p_profile::text), 'アカウント管理の権限がありません');
  end if;
  if p.id is null then return public.fail('アカウントが見つかりません'); end if;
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
