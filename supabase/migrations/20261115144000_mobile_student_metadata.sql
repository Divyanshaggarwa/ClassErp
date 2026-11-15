alter table public.students
  add column if not exists email text,
  add column if not exists custom_data jsonb;

update public.students
set custom_data = '{}'::jsonb
where custom_data is null;

alter table public.students
  alter column custom_data set default '{}'::jsonb,
  alter column custom_data set not null;
