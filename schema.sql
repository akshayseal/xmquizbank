-- Run this once in Supabase: SQL Editor > New query > paste > Run.

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  role text not null default 'contributor' check (role in ('admin','reviewer','contributor'))
);

create table questions (
  id uuid primary key default gen_random_uuid(),
  fmt text not null,
  f jsonb not null default '{}',
  topic text default '',
  df text default 'Medium',
  st text not null default 'Draft' check (st in ('Draft','Verified','Approved')),
  src text default '',
  notes text default '',
  verdict jsonb,
  created_by uuid default auth.uid() references auth.users,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index on questions (fmt, st);

create function my_role() returns text language sql security definer stable set search_path = public
as $$ select role from profiles where id = auth.uid() $$;

create function handle_new_user() returns trigger language plpgsql security definer set search_path = public
as $$ begin insert into profiles (id, email) values (new.id, new.email); return new; end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

create function touch() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
create trigger questions_touch before update on questions for each row execute function touch();

alter table profiles enable row level security;
alter table questions enable row level security;

create policy p_read on profiles for select to authenticated using (true);
create policy p_admin on profiles for update to authenticated using (my_role() = 'admin');

-- Everyone signed in can read the bank (helps avoid repeats).
create policy q_read on questions for select to authenticated using (true);
-- Contributors can add Drafts only. Reviewers and admins can add anything.
create policy q_ins on questions for insert to authenticated
  with check (created_by = auth.uid() and (my_role() in ('admin','reviewer') or st = 'Draft'));
-- Contributors can edit or delete only their own Drafts.
create policy q_upd on questions for update to authenticated
  using (my_role() in ('admin','reviewer') or (created_by = auth.uid() and st = 'Draft'))
  with check (my_role() in ('admin','reviewer') or (created_by = auth.uid() and st = 'Draft'));
create policy q_del on questions for delete to authenticated
  using (my_role() in ('admin','reviewer') or (created_by = auth.uid() and st = 'Draft'));
