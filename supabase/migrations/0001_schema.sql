-- YourStory AI: core schema, ownership constraints and Row Level Security.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique
    check (username is null or (username ~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$' and username !~ '--')),
  display_name text not null default '' check (char_length(display_name) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  confirm_broad_changes boolean not null default true,
  github_consent_at timestamptz,
  -- Training on private data is opt-in and off by default.
  allow_training boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.portfolio_templates (
  id text primary key,
  name text not null,
  description text not null,
  position int not null default 0
);

insert into public.portfolio_templates (id, name, description, position) values
  ('obsidian', 'Obsidian 3D', 'Dark, metallic, quietly lit.', 1),
  ('swiss', 'Swiss Editorial', 'Strict grid and generous space.', 2),
  ('brutalist', 'Neo Brutalist', 'Loud type, hard edges.', 3),
  ('creative', 'Creative Developer', 'Interactive scene and immersive projects.', 4),
  ('minimal', 'Minimal Professional', 'Calm and recruiter friendly.', 5);

create table public.portfolios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  template_id text not null default 'minimal' references public.portfolio_templates (id),
  theme jsonb not null,
  profile jsonb not null,
  experience jsonb not null default '[]',
  education jsonb not null default '[]',
  skills jsonb not null default '[]',
  certifications jsonb not null default '[]',
  achievements jsonb not null default '[]',
  styles jsonb not null default '{}',
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.portfolio_sections (
  portfolio_id uuid not null,
  user_id uuid not null,
  section_id text not null,
  type text not null,
  title text not null default '',
  visible boolean not null default true,
  body text not null default '',
  position int not null,
  primary key (portfolio_id, section_id),
  -- The composite key makes it impossible to attach rows to another user's portfolio.
  foreign key (portfolio_id, user_id) references public.portfolios (id, user_id) on delete cascade
);

create table public.portfolio_projects (
  portfolio_id uuid not null,
  user_id uuid not null,
  project_id text not null,
  data jsonb not null,
  position int not null,
  primary key (portfolio_id, project_id),
  foreign key (portfolio_id, user_id) references public.portfolios (id, user_id) on delete cascade
);

create table public.portfolio_revisions (
  id uuid primary key default gen_random_uuid(),
  portfolio_id uuid not null,
  user_id uuid not null,
  label text not null check (char_length(label) <= 200),
  doc jsonb not null,
  created_at timestamptz not null default now(),
  foreign key (portfolio_id, user_id) references public.portfolios (id, user_id) on delete cascade
);
create index on public.portfolio_revisions (portfolio_id, created_at desc);

create table public.ai_edit_history (
  id uuid primary key default gen_random_uuid(),
  portfolio_id uuid not null,
  user_id uuid not null,
  target text,
  instruction text not null check (char_length(instruction) <= 1000),
  summary text not null check (char_length(summary) <= 400),
  operations jsonb not null,
  provider text not null,
  status text not null default 'proposed' check (status in ('proposed', 'applied', 'discarded')),
  created_at timestamptz not null default now(),
  foreign key (portfolio_id, user_id) references public.portfolios (id, user_id) on delete cascade
);
create index on public.ai_edit_history (user_id, created_at desc);

-- Written only by the server after it has verified the installation with GitHub.
create table public.github_installations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  installation_id bigint not null,
  account_login text not null,
  account_type text not null check (account_type in ('User', 'Organization')),
  repository_selection text not null check (repository_selection in ('all', 'selected')),
  owned_by_user boolean not null default false,
  status text not null default 'active' check (status in ('active', 'revoked', 'suspended')),
  connected_at timestamptz not null default now(),
  unique (user_id, installation_id),
  unique (id, user_id)
);

create table public.github_repositories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  installation_ref uuid not null,
  repo_id bigint not null,
  full_name text not null,
  is_private boolean not null,
  is_fork boolean not null default false,
  description text not null default '',
  html_url text not null,
  pushed_at timestamptz,
  analysis jsonb,
  analyzed_at timestamptz,
  user_pinned boolean not null default false,
  unique (user_id, repo_id),
  foreign key (installation_ref, user_id) references public.github_installations (id, user_id) on delete cascade
);

create table public.resume_files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  storage_path text,
  file_name text not null check (char_length(file_name) <= 255),
  mime_type text not null,
  size_bytes int not null check (size_bytes > 0 and size_bytes <= 5242880),
  status text not null default 'uploaded' check (status in ('uploaded', 'processing', 'review', 'applied', 'failed')),
  extraction jsonb,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.resume_files (user_id, created_at desc);

-- The only table anonymous visitors can read, and it holds a sanitised snapshot.
create table public.published_portfolios (
  portfolio_id uuid primary key,
  user_id uuid not null,
  slug text not null unique
    check (slug ~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$' and slug !~ '--'),
  snapshot jsonb not null,
  is_public boolean not null default true,
  published_at timestamptz not null default now(),
  foreign key (portfolio_id, user_id) references public.portfolios (id, user_id) on delete cascade
);

create table public.rate_limits (
  key text primary key,
  window_start timestamptz not null,
  hits int not null
);

create table public.security_events (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles (id) on delete set null,
  event text not null,
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);

-- ── Triggers ──────────────────────────────────────────────────────────
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 200));
  insert into public.user_preferences (user_id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

create trigger touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger touch before update on public.portfolios for each row execute function public.touch_updated_at();
create trigger touch before update on public.resume_files for each row execute function public.touch_updated_at();

-- ── Atomic draft save (runs with the caller's rights, so RLS applies) ──
create function public.save_portfolio_draft(p_portfolio_id uuid, p_expected_version int, p_doc jsonb)
returns int language plpgsql security invoker set search_path = '' as $$
declare
  new_version int;
  owner uuid := auth.uid();
begin
  update public.portfolios set
    template_id = p_doc ->> 'templateId',
    theme = p_doc -> 'theme',
    profile = p_doc -> 'profile',
    experience = p_doc -> 'experience',
    education = p_doc -> 'education',
    skills = p_doc -> 'skills',
    certifications = p_doc -> 'certifications',
    achievements = p_doc -> 'achievements',
    styles = p_doc -> 'styles',
    version = version + 1
  where id = p_portfolio_id and user_id = owner and version = p_expected_version
  returning version into new_version;

  if new_version is null then
    raise exception 'version_conflict' using errcode = 'P0001';
  end if;

  delete from public.portfolio_sections where portfolio_id = p_portfolio_id;
  insert into public.portfolio_sections (portfolio_id, user_id, section_id, type, title, visible, body, position)
  select p_portfolio_id, owner, s ->> 'id', s ->> 'type', s ->> 'title', (s ->> 'visible')::boolean, s ->> 'body', ord
  from jsonb_array_elements(p_doc -> 'sections') with ordinality as t(s, ord);

  delete from public.portfolio_projects where portfolio_id = p_portfolio_id;
  insert into public.portfolio_projects (portfolio_id, user_id, project_id, data, position)
  select p_portfolio_id, owner, p ->> 'id', p, ord
  from jsonb_array_elements(p_doc -> 'projects') with ordinality as t(p, ord);

  return new_version;
end $$;

-- ── Shared rate limiter (server only) ─────────────────────────────────
create function public.check_rate_limit(p_key text, p_limit int, p_window_seconds int)
returns boolean language plpgsql security definer set search_path = '' as $$
declare current_hits int;
begin
  insert into public.rate_limits as r (key, window_start, hits) values (p_key, now(), 1)
  on conflict (key) do update set
    hits = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning hits into current_hits;
  return current_hits <= p_limit;
end $$;

revoke all on function public.check_rate_limit(text, int, int) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, int, int) to service_role;
revoke all on function public.save_portfolio_draft(uuid, int, jsonb) from public, anon;
grant execute on function public.save_portfolio_draft(uuid, int, jsonb) to authenticated;

-- ── Row Level Security ────────────────────────────────────────────────
alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.portfolio_templates enable row level security;
alter table public.portfolios enable row level security;
alter table public.portfolio_sections enable row level security;
alter table public.portfolio_projects enable row level security;
alter table public.portfolio_revisions enable row level security;
alter table public.ai_edit_history enable row level security;
alter table public.github_installations enable row level security;
alter table public.github_repositories enable row level security;
alter table public.resume_files enable row level security;
alter table public.published_portfolios enable row level security;
alter table public.rate_limits enable row level security;
alter table public.security_events enable row level security;

-- Start from nothing, then grant exactly what each role needs.
revoke all on all tables in schema public from anon, authenticated;
grant all on all tables in schema public to service_role;

grant select on public.portfolio_templates to anon, authenticated;
create policy "templates are readable" on public.portfolio_templates for select using (true);

grant select, update (username, display_name) on public.profiles to authenticated;
create policy "own profile read" on public.profiles for select to authenticated using (id = auth.uid());
create policy "own profile update" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

grant select, update on public.user_preferences to authenticated;
create policy "own preferences read" on public.user_preferences for select to authenticated using (user_id = auth.uid());
create policy "own preferences update" on public.user_preferences for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update, delete on
  public.portfolios, public.portfolio_sections, public.portfolio_projects,
  public.portfolio_revisions, public.ai_edit_history, public.resume_files,
  public.published_portfolios
to authenticated;

create policy "own rows" on public.portfolios for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own rows" on public.portfolio_sections for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own rows" on public.portfolio_projects for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own rows" on public.portfolio_revisions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own rows" on public.ai_edit_history for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own rows" on public.resume_files for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own rows" on public.published_portfolios for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Anonymous visitors: public snapshots only, and never the owner's user id.
grant select (slug, snapshot, published_at, is_public) on public.published_portfolios to anon;
create policy "public portfolios are readable" on public.published_portfolios for select to anon using (is_public);

-- GitHub data is read-only for users; only the server writes it, so a user can
-- never claim somebody else's installation id.
grant select on public.github_installations, public.github_repositories to authenticated;
create policy "own installations read" on public.github_installations for select to authenticated
  using (user_id = auth.uid());
create policy "own repositories read" on public.github_repositories for select to authenticated
  using (user_id = auth.uid());

-- rate_limits and security_events have no policies: only service_role reaches them.
