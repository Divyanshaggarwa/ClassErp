create or replace function public.current_is_cr()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select s.is_cr
    from public.students as s
    where s.auth_user_id = auth.uid()
    limit 1
  ), false);
$$;

revoke all on function public.current_is_cr() from public;
grant execute on function public.current_is_cr() to anon, authenticated;
