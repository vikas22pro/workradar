-- WorkRadar schema. Run once in Supabase: SQL Editor > New query > paste > Run.
create table if not exists public.team_members (
  id    text primary key,
  name  text not null,
  role  text not null,
  color text not null default '#4A5568'
);

create table if not exists public.work_items (
  id            text primary key,
  source        text not null check (source in ('slack','jira','github','email')),
  kind          text not null,
  ref           text not null,
  title         text not null,
  summary       text not null default '',
  author        text not null,
  people        text[] not null default '{}',
  assignee      text references public.team_members(id),
  status        text not null default 'open' check (status in ('open','done')),
  created_at    timestamptz not null default now(),
  due_at        timestamptz,
  completed_at  timestamptz,
  snoozed_until timestamptz,
  signals       jsonb not null default '{}'::jsonb,
  thread        jsonb not null default '[]'::jsonb,
  related       text[] not null default '{}',
  -- Relationships: fixes/references merge into one situation; depends_on and possibly_related never merge.
  links         jsonb not null default '[]'::jsonb,
  -- Manager overrides
  linked_to     text references public.work_items(id),
  split         boolean not null default false,
  dismissed_related text[] not null default '{}'
);

create index if not exists work_items_status_idx on public.work_items (status);

-- Row Level Security.
-- DEMO POLICY: the app uses the public anon key with no login, so anon may read
-- everything and update only the action columns' rows. Do NOT use this with real
-- company data: in production, add Supabase Auth and scope policies to the
-- signed-in manager's team (e.g. using (team_id in (select team_id from memberships where user_id = auth.uid()))).
alter table public.team_members enable row level security;
alter table public.work_items  enable row level security;

drop policy if exists "demo read members" on public.team_members;
create policy "demo read members" on public.team_members for select to anon using (true);

drop policy if exists "demo read items" on public.work_items;
create policy "demo read items" on public.work_items for select to anon using (true);

drop policy if exists "demo update items" on public.work_items;
create policy "demo update items" on public.work_items for update to anon using (true) with check (true);

-- Explicit read access for these two tables only (works whether or not the project
-- grants API access to new tables automatically).
grant usage on schema public to anon;
grant select on public.team_members, public.work_items to anon;

-- Restrict what anon can change to the action and override fields only (no inserts/deletes, no editing titles or links).
revoke insert, delete on public.work_items from anon;
revoke update on public.work_items from anon;
grant update (assignee, status, completed_at, snoozed_until, thread, linked_to, split, dismissed_related) on public.work_items to anon;
