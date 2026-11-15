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
