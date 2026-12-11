-- Pickleball group app - Supabase schema.
-- Run once: Supabase > SQL Editor > New query > paste this whole file > Run.
-- Every table carries group_id so several groups can share one project.
-- Ratings are NOT stored: the app replays all matches (logic.js computeRatings), so editing or
-- deleting an old match always gives correct ratings.
-- Times of day (arrival, match time) are stored as local time without zone, as the app shows them.

create table groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text unique not null default substr(md5(random()::text || clock_timestamp()::text), 1, 10),
  settings jsonb not null default '{}'::jsonb,          -- K, kNew, newGames, marginBonus, hideUntil, gameTo
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  user_id uuid references auth.users(id),               -- null until the person opens the invite link and picks their name
  name text not null,
  role text not null default 'member' check (role in ('admin', 'member')),
  level text not null default 'mid' check (level in ('weak', 'mid', 'good')),  -- start rating 900 / 1000 / 1100
  bank_bin text, bank_account text, bank_name text,      -- for the VietQR code when this person books the court
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (group_id, user_id)
);

create table sessions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  play_date date not null,
  venue text,
  outdoor boolean not null default false,
  booker_id uuid references members(id) on delete set null,
  created_at timestamptz not null default now()
);

create table session_attendees (
  session_id uuid not null references sessions(id) on delete cascade,
  member_id uuid not null references members(id) on delete cascade,
  group_id uuid not null references groups(id) on delete cascade,
  arrived_at timestamp not null,                        -- used by the rotation queue
  paid_at text,                                         -- null = has not paid their share yet
  primary key (session_id, member_id)
);

create table expenses (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions(id) on delete cascade,
  group_id uuid not null references groups(id) on delete cascade,
  label text not null default '',
  amount integer not null default 0 check (amount >= 0), -- VND
  created_at timestamptz not null default now()
);

create table matches (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  session_id uuid not null references sessions(id) on delete cascade,
  format text not null check (format in ('singles', 'doubles')),
  score_a smallint not null default 0, score_b smallint not null default 0,   -- 0-0 = no score entered
  game_to smallint not null default 11,
  winner char(1) not null check (winner in ('A', 'B')),
  played_at timestamp not null,
  created_by uuid default auth.uid() references auth.users(id)
);

create table match_players (
  match_id uuid not null references matches(id) on delete cascade,
  member_id uuid not null references members(id) on delete cascade,
  group_id uuid not null references groups(id) on delete cascade,
  team char(1) not null check (team in ('A', 'B')),
  slot smallint not null default 0,                     -- position on the court picture
  primary key (match_id, member_id)
);

create index on members (user_id);
create index on sessions (group_id, play_date);
create index on matches (group_id, played_at);
create index on match_players (member_id);

-- ---------- Helpers (security definer so they can look at members without RLS loops) ----------

create function is_member(g uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where group_id = g and user_id = auth.uid())
$$;

create function is_admin(g uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where group_id = g and user_id = auth.uid() and role = 'admin')
$$;

create function is_booker(sid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from sessions s join members m on m.id = s.booker_id where s.id = sid and m.user_id = auth.uid())
$$;

-- A member may edit their own name and bank details, but not their role, level, link or status.
create function guard_member_update() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('pb.claiming', true), '') <> 'on' and not is_admin(old.group_id) then
    new.role := old.role; new.user_id := old.user_id; new.group_id := old.group_id;
    new.level := old.level; new.active := old.active;
  end if;
  return new;
end $$;
create trigger guard_member_update before update on members for each row execute function guard_member_update();

-- ---------- Group creation and invite links ----------

create function create_group(p_group_name text, p_my_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare g uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  insert into groups (name, created_by) values (trim(p_group_name), auth.uid()) returning id into g;
  insert into members (group_id, user_id, name, role) values (g, auth.uid(), trim(p_my_name), 'admin');
  return g;
end $$;

-- What someone opening an invite link sees: the group name and the names nobody has claimed yet.
create function join_info(p_code text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('group_id', g.id, 'name', g.name, 'members',
    coalesce((select json_agg(json_build_object('id', m.id, 'name', m.name) order by m.name)
              from members m where m.group_id = g.id and m.user_id is null and m.active), '[]'::json))
  from groups g where g.invite_code = p_code
$$;

-- Link the signed-in account to an existing name (p_member_id) or add a new member (p_new_name).
create function claim_member(p_code text, p_member_id uuid, p_new_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare g uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select id into g from groups where invite_code = p_code;
  if g is null then raise exception 'This invite link is wrong or has changed'; end if;
  if exists (select 1 from members where group_id = g and user_id = auth.uid()) then return g; end if;
  perform set_config('pb.claiming', 'on', true);
  if p_member_id is not null then
    update members set user_id = auth.uid() where id = p_member_id and group_id = g and user_id is null;
    if not found then raise exception 'Someone has already claimed this name'; end if;
  else
    if coalesce(trim(p_new_name), '') = '' then raise exception 'Enter a name'; end if;
    insert into members (group_id, user_id, name) values (g, auth.uid(), trim(p_new_name));
  end if;
  return g;
end $$;

-- ---------- Access rules ----------
-- Members: read everything in their group, check in, record and fix matches, mark payments,
--          edit their own name/bank details.
-- Admins:  also manage members and settings, delete matches and sessions.
-- Costs:   admins and the session's booker.

alter table groups enable row level security;
alter table members enable row level security;
alter table sessions enable row level security;
alter table session_attendees enable row level security;
alter table expenses enable row level security;
alter table matches enable row level security;
alter table match_players enable row level security;

create policy "read group" on groups for select using (is_member(id));
create policy "admin edits group" on groups for update using (is_admin(id));

create policy "read members" on members for select using (is_member(group_id));
create policy "admin adds members" on members for insert with check (is_admin(group_id));
create policy "edit members" on members for update using (is_admin(group_id) or user_id = auth.uid());
create policy "admin deletes members" on members for delete using (is_admin(group_id));

create policy "read sessions" on sessions for select using (is_member(group_id));
create policy "members add sessions" on sessions for insert with check (is_member(group_id));
create policy "members edit sessions" on sessions for update using (is_member(group_id));
create policy "admin deletes sessions" on sessions for delete using (is_admin(group_id));

create policy "attendance" on session_attendees for all using (is_member(group_id)) with check (is_member(group_id));

create policy "read expenses" on expenses for select using (is_member(group_id));
create policy "manage expenses" on expenses for all
  using (is_admin(group_id) or is_booker(session_id)) with check (is_admin(group_id) or is_booker(session_id));

create policy "read matches" on matches for select using (is_member(group_id));
create policy "members record matches" on matches for insert with check (is_member(group_id));
create policy "members fix matches" on matches for update using (is_member(group_id));
create policy "admin deletes matches" on matches for delete using (is_admin(group_id));

create policy "match players" on match_players for all using (is_member(group_id)) with check (is_member(group_id));

-- ---------- API access (newer Supabase projects may not grant this automatically) ----------
-- Signed-in users reach the tables through the Data API; the policies above decide which rows.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on groups, members, sessions, session_attendees, expenses, matches, match_players to authenticated;
grant execute on function is_member(uuid), is_admin(uuid), is_booker(uuid),
  create_group(text, text), join_info(text), claim_member(text, uuid, text) to authenticated;

-- ---------- Live updates: other phones refresh when someone records a match ----------
alter publication supabase_realtime add table groups, members, sessions, session_attendees, expenses, matches, match_players;

-- Next: run 002_session_close.sql (closing a session locks it), then 003_requests_and_delete.sql, then 004_member_guard.sql
-- (invite links become join requests an admin approves; claim_member below is dropped there).
