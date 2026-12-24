-- 011_delete_user_account.sql: Función RPC para que el usuario pueda eliminar su propia cuenta permanentemente.

create or replace function public.delete_user_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  current_uid uuid := auth.uid();
begin
  if current_uid is null then
    raise exception 'No autorizado';
  end if;

  delete from auth.users where id = current_uid;
end;
$$;

revoke all on function public.delete_user_account() from public;
grant execute on function public.delete_user_account() to authenticated;
