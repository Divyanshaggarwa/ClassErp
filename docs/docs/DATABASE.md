# Database: Schema, RLS and RPC

Source of truth: `supabase/migrations/*.sql`. The SQL below is the intended baseline; split it into migrations (`0001_schema.sql`, `0002_rls.sql`, `0003_rpc.sql`, `0004_cron.sql`).

## 1. Entity overview
```text
users 1─┐                       subjects 1──* sessions 1──1 session_secrets
        ├──* attendance *──1 sessions       sessions 1──* attendance
        ├──* audit_log                      sessions 1──* passkey_attempts
```
Present-only storage (ADR 002): absentees = roster minus non-revoked attendance rows.

## 2. Schema
```sql
create extension if not exists pgcrypto;

create type user_role      as enum ('student', 'cr');
create type session_status as enum ('live', 'ended');
create type mark_source    as enum ('self', 'cr');
create type audit_action   as enum ('mark_present', 'mark_absent', 'session_start', 'session_end',
                                    'session_resume', 'session_extend', 'password_reset', 'export_created');

create table public.users (
  id                   uuid primary key references auth.users(id) on delete cascade,
  erp_id               text not null unique,
  serial_no            int  not null unique,   -- CLASS ROLL NUMBER 1..53 (CSV order)
  name                 text not null,
  exam_roll_no         text unique,            -- university/exam roll no, entered by the user
  father_name          text,
  contact              text,
  email                text,                   -- optional
  role                 user_role not null default 'student',
  must_change_password boolean not null default true,
  profile_completed    boolean not null default false,
  first_login_at       timestamptz,            -- set when the password is first changed
  last_seen_at         timestamptz,            -- updated by touch_last_seen()
  is_active            boolean not null default true,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create table public.subjects (
  id        int generated always as identity primary key,
  code      text not null unique,
  name      text not null,
  sort_order int not null default 0,
  is_active boolean not null default true
);  -- exactly 7 rows for this class

create table public.sessions (
  id            uuid primary key default gen_random_uuid(),
  subject_id    int  not null references public.subjects(id),
  started_by    uuid not null references public.users(id),
  status        session_status not null default 'live',
  started_at    timestamptz not null default now(),
  expires_at    timestamptz not null,
  ended_at      timestamptz,
  resume_count  int not null default 0
);
-- Only one live session at any time:
create unique index one_live_session on public.sessions ((true)) where status = 'live';
create index sessions_started_at_idx on public.sessions (started_at desc);

-- Passkey is isolated so it can never leak through SELECT on sessions.
create table public.session_secrets (
  session_id uuid primary key references public.sessions(id) on delete cascade,
  passkey    text not null check (passkey ~ '^[0-9]{6}$')
);

create table public.attendance (
  id          bigint generated always as identity primary key,
  session_id  uuid not null references public.sessions(id) on delete cascade,
  student_id  uuid not null references public.users(id),
  marked_by   mark_source not null default 'self',
  revoked     boolean not null default false,
  resume_round int not null default 0,        -- 0 = original window, >=1 = marked after a resume ("Late")
  marked_at   timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (session_id, student_id)
);
create index attendance_student_idx on public.attendance (student_id);

create table public.audit_log (
  id                bigint generated always as identity primary key,
  actor_id          uuid not null references public.users(id),
  session_id        uuid references public.sessions(id) on delete set null,
  target_student_id uuid references public.users(id),
  action            audit_action not null,
  note              text,
  created_at        timestamptz not null default now()
);

create table public.passkey_attempts (
  session_id   uuid not null references public.sessions(id) on delete cascade,
  student_id   uuid not null references public.users(id),
  failed_count int  not null default 0,
  last_try_at  timestamptz not null default now(),
  primary key (session_id, student_id)
);

-- Every generated PDF/CSV is stored and listed in the Exports library.
create table public.session_exports (
  id            uuid primary key default gen_random_uuid(),
  session_id    uuid not null references public.sessions(id) on delete cascade,
  kind          text not null check (kind in ('pdf', 'csv')),
  columns       text[] not null,
  scope         text not null check (scope in ('present', 'all')),
  storage_path  text not null,               -- exports/<session_id>/<id>.pdf in a PRIVATE bucket
  size_bytes    int,
  created_by    uuid not null references public.users(id),
  created_at    timestamptz not null default now()
);
create index session_exports_session_idx on public.session_exports (session_id, created_at desc);

-- Optional (Phase 8): push notifications when a session starts.
create table public.push_tokens (
  user_id    uuid not null references public.users(id) on delete cascade,
  token      text not null,
  platform   text not null check (platform in ('android', 'ios', 'web')),
  updated_at timestamptz not null default now(),
  primary key (user_id, token)
);
```

### Derived onboarding status
```sql
create view public.user_onboarding as
select id,
  case when first_login_at is null then 'not_logged_in'
       when not profile_completed  then 'profile_pending'
       else 'active' end as onboarding_status
from public.users;
```

## 3. Helper functions
```sql
create or replace function public.is_cr() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.users where id = auth.uid() and role = 'cr' and is_active);
$$;

create or replace function public.server_time() returns timestamptz
language sql stable as $$ select now(); $$;
```

## 4. Row Level Security
Enable RLS on **every** table. Direct writes to `attendance`, `sessions`, `session_secrets`, `audit_log`, `passkey_attempts` are **denied**; all writes go through RPCs (section 5).

```sql
alter table public.users            enable row level security;
alter table public.subjects         enable row level security;
alter table public.sessions         enable row level security;
alter table public.session_secrets  enable row level security;
alter table public.attendance       enable row level security;
alter table public.audit_log        enable row level security;
alter table public.passkey_attempts enable row level security;
alter table public.session_exports  enable row level security;
alter table public.push_tokens      enable row level security;

-- users
create policy users_select_self on public.users for select using (id = auth.uid());
create policy users_select_cr   on public.users for select using (public.is_cr());
-- No direct UPDATE: profile changes use complete_profile(); CR edits use admin RPCs.

-- subjects: readable by any signed-in user; writes only via migrations/CR RPC
create policy subjects_read on public.subjects for select to authenticated using (true);

-- sessions: readable by signed-in users (contains NO secret)
create policy sessions_read on public.sessions for select to authenticated using (true);

-- session_secrets: only CR can read (needed to display the passkey)
create policy secrets_cr_read on public.session_secrets for select using (public.is_cr());

-- attendance
create policy attendance_select_self on public.attendance for select using (student_id = auth.uid());
create policy attendance_select_cr   on public.attendance for select using (public.is_cr());

-- audit_log: CR read only
create policy audit_cr_read on public.audit_log for select using (public.is_cr());

-- passkey_attempts: CR read only (to see lock events)
create policy attempts_cr_read on public.passkey_attempts for select using (public.is_cr());

-- exports: CR only (files live in a private Storage bucket; access via short-lived signed URLs)
create policy exports_cr_read on public.session_exports for select using (public.is_cr());

-- push tokens: owner only
create policy push_owner on public.push_tokens for all using (user_id = auth.uid()) with check (user_id = auth.uid());
```
Revoke default grants: `revoke insert, update, delete on all tables in schema public from anon, authenticated;`

> **Why the original design was unsafe:** with a `passkey` column on `sessions` and a "students can SELECT sessions" policy, any student could read the code from the API and mark themselves present from anywhere. Isolating the secret and validating in an RPC closes that hole.

## 5. RPC functions (all `security definer`, `set search_path = public`)

### `start_session(p_subject_id int) → sessions`
```sql
create or replace function public.start_session(p_subject_id int)
returns public.sessions language plpgsql security definer set search_path = public as $$
declare s public.sessions;
begin
  if not public.is_cr() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;

  -- close stale or existing live sessions
  update public.sessions set status = 'ended', ended_at = now() where status = 'live';

  insert into public.sessions (subject_id, started_by, expires_at)
  values (p_subject_id, auth.uid(), now() + interval '15 minutes')
  returning * into s;

  insert into public.session_secrets (session_id, passkey)
  values (s.id, lpad((floor(random() * 1000000))::int::text, 6, '0'));
  -- Prefer a CSPRNG: lpad((get_byte(gen_random_bytes(4),0)*16777216 + ... ) % 1000000)::text, 6, '0')

  insert into public.audit_log (actor_id, session_id, action) values (auth.uid(), s.id, 'session_start');
  return s;
end $$;
```
Use a CSPRNG (`gen_random_bytes`) for the passkey in the real migration.

### `mark_attendance(p_session_id uuid, p_passkey text) → jsonb`
```sql
create or replace function public.mark_attendance(p_session_id uuid, p_passkey text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  u public.users; s public.sessions; secret text; fails int;
begin
  select * into u from public.users where id = auth.uid() and is_active;
  if u.id is null then return jsonb_build_object('ok', false, 'code', 'FORBIDDEN'); end if;
  if u.must_change_password or not u.profile_completed then
    return jsonb_build_object('ok', false, 'code', 'PROFILE_INCOMPLETE'); end if;

  select * into s from public.sessions where id = p_session_id;
  if s.id is null or s.status <> 'live' or s.expires_at <= now() then
    return jsonb_build_object('ok', false, 'code', 'SESSION_ENDED'); end if;

  insert into public.passkey_attempts (session_id, student_id) values (s.id, u.id)
    on conflict do nothing;
  select failed_count into fails from public.passkey_attempts
    where session_id = s.id and student_id = u.id for update;
  if fails >= 5 then return jsonb_build_object('ok', false, 'code', 'LOCKED'); end if;

  select passkey into secret from public.session_secrets where session_id = s.id;
  if secret is distinct from p_passkey then
    update public.passkey_attempts set failed_count = failed_count + 1, last_try_at = now()
      where session_id = s.id and student_id = u.id;
    return jsonb_build_object('ok', false, 'code', 'WRONG_PASSKEY', 'attempts_left', 4 - fails);
  end if;

  insert into public.attendance (session_id, student_id, marked_by, resume_round)
  values (s.id, u.id, 'self', s.resume_count)
  on conflict (session_id, student_id) do nothing;

  -- A CR override (revoked = true) must never be silently undone by the student.
  if exists (select 1 from public.attendance
             where session_id = s.id and student_id = u.id and revoked) then
    return jsonb_build_object('ok', false, 'code', 'REVOKED_BY_CR');
  end if;
  return jsonb_build_object('ok', true, 'code', 'MARKED');
end $$;
```
*Idempotent:* a double-tap hits `on conflict do nothing` and still returns `MARKED`.

### Other RPCs (same pattern: check `is_cr()`, mutate, write `audit_log`)
| Function | Behaviour |
|---|---|
| `end_session(p_session_id)` | `status='ended'`, `ended_at=now()` |
| `resume_session(p_session_id)` | Only if the session ended ≤ 24 h ago and no other session is live. Sets `status='live'`, `expires_at=now()+10 min`, **new passkey**, `resume_count+1` |
| `extend_session(p_session_id, p_minutes int default 5)` | Only if live; `expires_at += minutes` (cap total at 60 min) |
| `cr_set_attendance(p_session_id, p_student_id, p_present bool, p_note text default null)` | Upsert row with `marked_by='cr'`, `revoked = not p_present`; audit `mark_present`/`mark_absent`. Works on live **and** past sessions (history editing) |
| `complete_profile(p_father_name, p_contact, p_exam_roll_no, p_email default null)` | Updates caller's row (name, class roll and ERP ID are never editable), validates unique exam roll no, sets `profile_completed = true` |
| `acknowledge_password_changed()` | Sets `must_change_password = false` and `first_login_at = coalesce(first_login_at, now())` after `auth.updateUser({password})` succeeds |
| `touch_last_seen()` | Updates `last_seen_at` (called on app open, throttled to once per 5 min) |
| `get_live_session()` | Returns the live session (with `expires_at`) or null, and ends it if expired |
| `session_roster(p_session_id)` | CR: roster joined with attendance, sorted by `serial_no` |
| `attendance_stats()` | CR: total sessions, class average, per-subject %, per-student % |
| `student_directory()` | CR: all users with class roll, name, ERP ID, `onboarding_status`, `last_seen_at`, overall attendance % |
| `student_detail(p_student_id)` | CR: profile fields, per-subject %, per-session status list |
| `my_history(p_subject_id?, p_status?, p_month?)` | Student: own sessions with Present/Absent/Late, `marked_at`, `marked_by` |
| `my_subject_stats()` | Student: held/present/% per subject, overall %, `sessions_needed_for_75` = `max(0, 3·held − 4·present)` |
| `list_exports(p_session_id?)` | CR: Exports library rows |
| `resume_eligible(p_session_id)` | Boolean helper used by the UI |

## 6. Scheduled job
```sql
select cron.schedule('expire-sessions', '* * * * *', $$
  update public.sessions set status = 'ended', ended_at = now()
  where status = 'live' and expires_at <= now();
$$);
```

## 7. Realtime
```sql
alter publication supabase_realtime add table public.attendance, public.sessions;
```
RLS applies to realtime: CRs receive all attendance events; students only their own.

## 8. Queries
**Absent list**
```sql
select u.* from users u
where u.is_active
  and not exists (select 1 from attendance a
                  where a.session_id = :sid and a.student_id = u.id and not a.revoked)
order by u.serial_no;
```
**Attendance % per subject** = non-revoked marks ÷ (sessions × roster size at that time). CR accounts are class members and are included in the denominator.

## 9. Seeding
**Input:** `scripts/students.csv` (**gitignored**, contains personal data)
```csv
erp_id,name,father_name,contact,role
```
- `role` must be `student` or `cr`. Expected: 51 `student` + 2 `cr` = 53 rows.
- `exam_roll_no` is *not* in the CSV; each user enters it in the profile step (email is optional).
- `serial_no` (the **class roll number**) = 1…53 in CSV row order (sort the CSV the way faculty expects before seeding).
- Subjects come from `scripts/subjects.json` (`[{ "code": "...", "name": "..." }]`, 7 entries).

`scripts/seed.ts` validates every row (Zod), creates auth users via the Admin API (`<erp_id>@<ERP_EMAIL_DOMAIN>`, password = ERP ID, `must_change_password = true`), upserts `users` rows, upserts subjects, and prints a summary (counts by role). It is idempotent (keyed on `erp_id`) and refuses to run if the row count or CR count is unexpected unless `--force` is passed.

> **Check before seeding:** Supabase's minimum password length (Auth settings) must be ≤ the shortest ERP ID, because the default password is the ERP ID. The 8-character rule is enforced at the *change-password* step in the app, not at seeding.

## 10. Storage
Private bucket `exports` (no public access, no anon/authenticated policies). Only the Next.js export route (service role) writes; CRs download through short-lived (60 s) signed URLs created by the route after checking `is_cr()`. Retention: keep for the academic year.
