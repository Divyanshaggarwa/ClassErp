-- Apply in the Supabase SQL Editor for projects where these migrations have not been run.
-- Safe to rerun; preserves existing rows and refreshes the PostgREST schema cache.
BEGIN;

-- Source: supabase\migrations\20260101000000_fix_current_is_cr_rls.sql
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

-- Source: supabase\migrations\20261115144000_mobile_student_metadata.sql
alter table public.students
  add column if not exists email text,
  add column if not exists custom_data jsonb;

update public.students
set custom_data = '{}'::jsonb
where custom_data is null;

alter table public.students
  alter column custom_data set default '{}'::jsonb,
  alter column custom_data set not null;

-- Source: supabase\migrations\20261115150000_mobile_forms_vault.sql
create table if not exists public.forms (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  fields jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.form_responses (
  id uuid primary key default gen_random_uuid(),
  form_id uuid not null references public.forms(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  answers jsonb,
  created_at timestamptz not null default now(),
  unique (form_id, student_id)
);

alter table public.form_responses
  add column if not exists answers jsonb;

create table if not exists public.vault_items (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.vault_items(id) on delete cascade,
  name text not null,
  type text not null check (type in ('folder', 'file')),
  file_url text,
  file_type text,
  file_size bigint,
  uploaded_by uuid references public.students(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists form_responses_student_id_idx
  on public.form_responses (student_id);
create index if not exists vault_items_parent_id_idx
  on public.vault_items (parent_id);

alter table public.forms enable row level security;
alter table public.form_responses enable row level security;
alter table public.vault_items enable row level security;

drop policy if exists "forms_active_read" on public.forms;
create policy "forms_active_read" on public.forms for select
  to authenticated
  using (is_active or public.current_is_cr());
drop policy if exists "forms_cr_all" on public.forms;
create policy "forms_cr_all" on public.forms for all
  to authenticated
  using (public.current_is_cr())
  with check (public.current_is_cr());

drop policy if exists "form_responses_cr_all" on public.form_responses;
create policy "form_responses_cr_all" on public.form_responses for all
  to authenticated
  using (public.current_is_cr())
  with check (public.current_is_cr());
drop policy if exists "form_responses_self_read" on public.form_responses;
create policy "form_responses_self_read" on public.form_responses for select
  to authenticated
  using (exists (
    select 1 from public.students s
    where s.id = form_responses.student_id and s.auth_user_id = auth.uid()
  ));
drop policy if exists "form_responses_self_insert" on public.form_responses;
create policy "form_responses_self_insert" on public.form_responses for insert
  to authenticated
  with check (
    exists (
      select 1 from public.students s
      where s.id = form_responses.student_id and s.auth_user_id = auth.uid()
    )
    and exists (
      select 1 from public.forms f
      where f.id = form_responses.form_id and f.is_active
    )
  );

drop policy if exists "vault_items_authenticated_read" on public.vault_items;
create policy "vault_items_authenticated_read" on public.vault_items for select
  to authenticated
  using (true);
drop policy if exists "vault_items_cr_all" on public.vault_items;
create policy "vault_items_cr_all" on public.vault_items for all
  to authenticated
  using (public.current_is_cr())
  with check (public.current_is_cr());

insert into storage.buckets (id, name, public)
values ('vault', 'vault', true)
on conflict (id) do update set public = true;

drop policy if exists "vault_cr_upload" on storage.objects;
create policy "vault_cr_upload" on storage.objects for insert
  to authenticated
  with check (bucket_id = 'vault' and public.current_is_cr());
drop policy if exists "vault_cr_update" on storage.objects;
create policy "vault_cr_update" on storage.objects for update
  to authenticated
  using (bucket_id = 'vault' and public.current_is_cr())
  with check (bucket_id = 'vault' and public.current_is_cr());
drop policy if exists "vault_cr_delete" on storage.objects;
create policy "vault_cr_delete" on storage.objects for delete
  to authenticated
  using (bucket_id = 'vault' and public.current_is_cr());

-- Source: supabase\migrations\20261115155700_mobile_live_attendance_announcements.sql
alter table public.sessions
  add column if not exists require_gps boolean not null default false;

alter table public.attendance
  add column if not exists device_fingerprint text;

create table if not exists public.session_secrets (
  session_id uuid primary key references public.sessions(id) on delete cascade,
  passkey text not null,
  created_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1
      from pg_constraint
      where contype = 'f'
        and conrelid = 'public.session_secrets'::regclass
        and confrelid = 'public.sessions'::regclass
        and conkey = array[(
          select attnum from pg_attribute
          where attrelid = 'public.session_secrets'::regclass and attname = 'session_id'
        )]::smallint[]
        and confkey = array[(
          select attnum from pg_attribute
          where attrelid = 'public.sessions'::regclass and attname = 'id'
        )]::smallint[]
  ) then
    alter table public.session_secrets
      add constraint session_secrets_session_id_fkey
      foreign key (session_id) references public.sessions(id) on delete cascade;
  end if;
end;
$$;

insert into public.session_secrets (session_id, passkey)
select id, passkey
from public.sessions
on conflict (session_id) do update set passkey = excluded.passkey;

create or replace function public.sync_session_secret()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.session_secrets (session_id, passkey)
  values (new.id, new.passkey)
  on conflict (session_id) do update set passkey = excluded.passkey;
  return new;
end;
$$;

drop trigger if exists sessions_sync_secret on public.sessions;
create trigger sessions_sync_secret
after insert or update of passkey on public.sessions
for each row execute function public.sync_session_secret();

create table if not exists public.attendance_attempts (
  session_id uuid not null references public.sessions(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  attempts integer not null default 0 check (attempts >= 0),
  device_fingerprint text not null,
  locked_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (session_id, student_id)
);

create unique index if not exists attendance_session_device_unique
  on public.attendance (session_id, device_fingerprint)
  where device_fingerprint is not null and status in ('present', 'late');

alter table public.session_secrets enable row level security;
alter table public.attendance_attempts enable row level security;

drop policy if exists "session_secrets_cr_only" on public.session_secrets;
create policy "session_secrets_cr_only" on public.session_secrets for all
  to authenticated
  using (public.current_is_cr())
  with check (public.current_is_cr());

revoke all on public.attendance_attempts from public, anon, authenticated;
grant all on public.attendance_attempts to service_role;
grant select on public.session_secrets to authenticated, service_role;

revoke select on public.sessions from public, anon, authenticated;
revoke select (passkey) on public.sessions from public, anon, authenticated;
grant select (
  id,
  subject_id,
  started_by,
  status,
  duration_minutes,
  extension_minutes,
  started_at,
  ends_at,
  ended_at,
  resumed_at,
  resume_count,
  total_students,
  created_at,
  require_gps
) on public.sessions to authenticated;

create or replace function public.mark_attendance(
  p_session_id uuid,
  p_passkey text,
  p_device_fingerprint text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student_id uuid;
  v_profile_completed boolean;
  v_session_status text;
  v_ends_at timestamptz;
  v_secret text;
  v_existing_status text;
  v_marked_by text;
  v_attempts integer;
  v_attempt_device text;
  v_locked_at timestamptz;
  v_attempts_left integer;
begin
  select s.id, s.profile_completed
    into v_student_id, v_profile_completed
    from public.students s
    where s.auth_user_id = auth.uid();

  if v_student_id is null or not v_profile_completed then
    return jsonb_build_object('ok', false, 'code', 'PROFILE_INCOMPLETE');
  end if;

  if p_device_fingerprint is null or p_device_fingerprint !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('ok', false, 'code', 'INVALID_DEVICE');
  end if;

  select s.status, s.ends_at
    into v_session_status, v_ends_at
    from public.sessions s
    where s.id = p_session_id;

  if not found or v_session_status <> 'live' or v_ends_at <= now() then
    return jsonb_build_object('ok', false, 'code', 'SESSION_ENDED');
  end if;

  select ss.passkey
    into v_secret
    from public.session_secrets ss
    where ss.session_id = p_session_id;

  if v_secret is null then
    return jsonb_build_object('ok', false, 'code', 'SESSION_UNAVAILABLE');
  end if;

  select a.status, a.marked_by
    into v_existing_status, v_marked_by
    from public.attendance a
    where a.session_id = p_session_id and a.student_id = v_student_id;

  if found then
    if v_existing_status = 'absent' and v_marked_by = 'cr_override' then
      return jsonb_build_object('ok', false, 'code', 'REVOKED_BY_CR');
    end if;
    if v_existing_status in ('present', 'late') then
      return jsonb_build_object('ok', true);
    end if;
  end if;

  if exists (
    select 1
      from public.attendance a
      where a.session_id = p_session_id
        and a.student_id <> v_student_id
        and a.device_fingerprint = p_device_fingerprint
        and a.status in ('present', 'late')
  ) then
    return jsonb_build_object('ok', false, 'code', 'DEVICE_ALREADY_USED');
  end if;

  insert into public.attendance_attempts (session_id, student_id, device_fingerprint)
    values (p_session_id, v_student_id, p_device_fingerprint)
    on conflict (session_id, student_id) do nothing;

  select aa.attempts, aa.device_fingerprint, aa.locked_at
    into v_attempts, v_attempt_device, v_locked_at
    from public.attendance_attempts aa
    where aa.session_id = p_session_id and aa.student_id = v_student_id
    for update;

  if v_attempt_device <> p_device_fingerprint then
    return jsonb_build_object('ok', false, 'code', 'DEVICE_CHANGED');
  end if;
  if v_locked_at is not null then
    return jsonb_build_object('ok', false, 'code', 'LOCKED');
  end if;

  if p_passkey is distinct from v_secret then
    v_attempts := v_attempts + 1;
    v_attempts_left := greatest(4 - v_attempts, 0);
    update public.attendance_attempts
      set attempts = v_attempts,
          locked_at = case when v_attempts >= 4 then now() else null end
      where session_id = p_session_id and student_id = v_student_id;

    if v_attempts >= 4 then
      return jsonb_build_object('ok', false, 'code', 'LOCKED', 'attempts_left', 0);
    end if;
    return jsonb_build_object('ok', false, 'code', 'WRONG_PASSKEY', 'attempts_left', v_attempts_left);
  end if;

  begin
    insert into public.attendance (
      session_id,
      student_id,
      status,
      marked_by,
      device_fingerprint
    ) values (
      p_session_id,
      v_student_id,
      'present',
      'self',
      p_device_fingerprint
    );
  exception when unique_violation then
    select a.status, a.marked_by
      into v_existing_status, v_marked_by
      from public.attendance a
      where a.session_id = p_session_id and a.student_id = v_student_id;
    if found and v_existing_status in ('present', 'late') then
      return jsonb_build_object('ok', true);
    end if;
    return jsonb_build_object('ok', false, 'code', 'DEVICE_ALREADY_USED');
  end;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.session_roster(p_session_id uuid)
returns table (
  id uuid,
  full_name text,
  erp_id text,
  class_roll integer,
  status text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.current_is_cr() then
    raise exception 'Only CRs can view the live roster.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.sessions s where s.id = p_session_id) then
    raise exception 'Session not found.' using errcode = 'P0002';
  end if;
  return query
    select st.id, st.full_name, st.erp_id, st.class_roll, a.status
      from public.students st
      left join public.attendance a
        on a.student_id = st.id and a.session_id = p_session_id
      order by st.class_roll;
end;
$$;

create or replace function public.cr_set_attendance(
  p_session_id uuid,
  p_student_id uuid,
  p_present boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.current_is_cr() then
    raise exception 'Only CRs can override attendance.' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.sessions s
    where s.id = p_session_id and s.status = 'live' and s.ends_at > now()
  ) then
    raise exception 'This session is not live.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.students st where st.id = p_student_id) then
    raise exception 'Student not found.' using errcode = 'P0002';
  end if;

  insert into public.attendance (session_id, student_id, status, marked_by, device_fingerprint)
    values (
      p_session_id,
      p_student_id,
      case when p_present then 'present' else 'absent' end,
      'cr_override',
      null
    )
    on conflict (session_id, student_id) do update
      set status = excluded.status,
          marked_by = excluded.marked_by,
          marked_at = now(),
          device_fingerprint = null;
  return true;
end;
$$;

create or replace function public.extend_session(
  p_session_id uuid,
  p_minutes integer default 5
)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ends_at timestamptz;
begin
  if not public.current_is_cr() then
    raise exception 'Only CRs can extend a session.' using errcode = '42501';
  end if;
  if p_minutes < 1 or p_minutes > 60 then
    raise exception 'Extension must be between 1 and 60 minutes.' using errcode = '22023';
  end if;
  update public.sessions
    set ends_at = ends_at + make_interval(mins => p_minutes),
        extension_minutes = extension_minutes + p_minutes
    where id = p_session_id and status = 'live' and ends_at > now()
    returning ends_at into v_ends_at;
  if v_ends_at is null then
    raise exception 'Session not found or no longer live.' using errcode = 'P0002';
  end if;
  return v_ends_at;
end;
$$;

create or replace function public.end_session(p_session_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.current_is_cr() then
    raise exception 'Only CRs can end a session.' using errcode = '42501';
  end if;
  update public.sessions
    set status = 'ended', ended_at = now()
    where id = p_session_id and status in ('live', 'paused');
  if not found then
    raise exception 'Session not found or already ended.' using errcode = 'P0002';
  end if;
  return true;
end;
$$;

revoke all on function public.mark_attendance(uuid, text, text) from public, anon;
revoke all on function public.session_roster(uuid) from public, anon;
revoke all on function public.cr_set_attendance(uuid, uuid, boolean) from public, anon;
revoke all on function public.extend_session(uuid, integer) from public, anon;
revoke all on function public.end_session(uuid) from public, anon;
grant execute on function public.mark_attendance(uuid, text, text) to authenticated;
grant execute on function public.session_roster(uuid) to authenticated;
grant execute on function public.cr_set_attendance(uuid, uuid, boolean) to authenticated;
grant execute on function public.extend_session(uuid, integer) to authenticated;
grant execute on function public.end_session(uuid) to authenticated;

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text not null,
  is_emergency boolean not null default false,
  created_by uuid not null constraint announcements_created_by_fkey references public.students(id) on delete restrict,
  created_at timestamptz not null default now()
);

create index if not exists announcements_created_at_idx
  on public.announcements (created_at desc);
alter table public.announcements enable row level security;

drop policy if exists "announcements_authenticated_read" on public.announcements;
create policy "announcements_authenticated_read" on public.announcements for select
  to authenticated using (true);
drop policy if exists "announcements_cr_all" on public.announcements;
create policy "announcements_cr_all" on public.announcements for all
  to authenticated
  using (public.current_is_cr())
  with check (public.current_is_cr());
grant select, insert, update, delete on public.announcements to authenticated;

create or replace view public.announcement_feed
with (security_invoker = false)
as
select
  a.id,
  a.title,
  a.message,
  a.is_emergency,
  a.created_at,
  s.full_name as cr_name
from public.announcements a
join public.students s on s.id = a.created_by;
grant select on public.announcement_feed to authenticated;

create table if not exists public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token text not null,
  platform text not null check (platform in ('ios', 'android', 'web')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.push_tokens drop constraint if exists push_tokens_token_key;
create unique index if not exists push_tokens_user_token_idx
  on public.push_tokens (user_id, token);

alter table public.push_tokens enable row level security;
drop policy if exists "push_tokens_owner_all" on public.push_tokens;
create policy "push_tokens_owner_all" on public.push_tokens for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
grant select, insert, update, delete on public.push_tokens to authenticated;
grant select on public.push_tokens to service_role;

do $$
declare
  table_name text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
  then
    foreach table_name in array array['announcements', 'attendance', 'sessions']
    loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = table_name
      ) then
        execute format('alter publication supabase_realtime add table public.%I', table_name);
      end if;
    end loop;
  end if;
end;
$$;

notify pgrst, 'reload schema';

COMMIT;
