-- =============================================================
-- ClassERP — schema v1 (CS-A, 53 students, 7 subjects)
-- =============================================================
create extension if not exists "pgcrypto";

-- ---------- STUDENTS (from CSV: erp_id, name, father_name, contact, role) ----------
create table public.students (
  id                    uuid primary key default gen_random_uuid(),
  class_roll            int unique not null,            -- 1..53, assigned at import
  erp_id                text unique not null,           -- e.g. 2024001
  full_name             text not null,
  father_name           text,
  mobile                text,
  university_roll       text unique,                    -- filled during profile completion
  auth_user_id          uuid unique references auth.users(id) on delete set null,
  is_cr                 boolean not null default false, -- true where csv.role = 'CR'
  must_change_password  boolean not null default true,
  profile_completed     boolean not null default false,
  created_at            timestamptz default now(),
  updated_at            timestamptz default now()
);

-- ---------- SUBJECTS (7 fixed) ----------
create table public.subjects (
  id           uuid primary key default gen_random_uuid(),
  code         text unique not null,                    -- CS301, CS302, ...
  name         text not null,
  faculty      text,
  semester     int default 5,
  icon         text default 'book',                     -- Material Symbol name
  created_at   timestamptz default now()
);

-- ---------- SESSIONS ----------
create table public.sessions (
  id                 uuid primary key default gen_random_uuid(),
  subject_id         uuid not null references public.subjects(id),
  started_by         uuid not null references public.students(id),
  passkey            text not null,                     -- 6-digit; reused on resume
  status             text not null default 'live'
                       check (status in ('live','ended','paused')),
  duration_minutes   int  not null default 15,
  extension_minutes  int  not null default 0,
  started_at         timestamptz not null default now(),
  ends_at            timestamptz not null,
  ended_at           timestamptz,
  resumed_at         timestamptz,                       -- last resume timestamp
  resume_count       int  not null default 0,
  total_students     int  not null default 53,
  created_at         timestamptz default now()
);

-- ---------- ATTENDANCE ----------
create table public.attendance (
  id           uuid primary key default gen_random_uuid(),
  session_id   uuid not null references public.sessions(id) on delete cascade,
  student_id   uuid not null references public.students(id),
  status       text not null check (status in ('present','late','absent')),
  marked_at    timestamptz default now(),
  marked_by    text not null check (marked_by in ('self','cr_override','auto')),
  unique (session_id, student_id)
);

-- ---------- INDEXES ----------
create index on public.sessions (status, ends_at);
create index on public.sessions (subject_id, started_at desc);
create index on public.attendance (session_id);
create index on public.attendance (student_id);

-- ---------- RLS ----------
alter table public.students   enable row level security;
alter table public.subjects   enable row level security;
alter table public.sessions   enable row level security;
alter table public.attendance enable row level security;

-- helper: is the current auth user a CR?
create or replace function public.current_is_cr()
returns boolean language sql stable as $$
  select coalesce((
    select is_cr from public.students where auth_user_id = auth.uid() limit 1
  ), false);
$$;

-- students
create policy "students_self_read" on public.students for select
  using (auth.uid() = auth_user_id);
create policy "students_cr_read"   on public.students for select
  using (public.current_is_cr());
create policy "students_self_update" on public.students for update
  using (auth.uid() = auth_user_id) with check (auth.uid() = auth_user_id);

-- subjects
create policy "subjects_read" on public.subjects for select
  using (auth.role() = 'authenticated');

-- sessions
create policy "sessions_read" on public.sessions for select
  using (auth.role() = 'authenticated');
create policy "sessions_cr_all" on public.sessions for all
  using (public.current_is_cr()) with check (public.current_is_cr());

-- attendance
create policy "attendance_cr_all" on public.attendance for all
  using (public.current_is_cr()) with check (public.current_is_cr());
create policy "attendance_self_read" on public.attendance for select
  using (exists (
    select 1 from public.students s
    where s.id = public.attendance.student_id and s.auth_user_id = auth.uid()
  ));
create policy "attendance_self_insert" on public.attendance for insert
  with check (exists (
    select 1 from public.students s
    where s.id = public.attendance.student_id and s.auth_user_id = auth.uid()
  ));