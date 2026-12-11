-- 1) Join requests: an invite link no longer lets people straight in. Opening it sends a request
-- (claiming an existing name or a new one) and a group admin approves or declines it.
-- 2) Deleting a session made by mistake (see the end of the file).
-- Run once in Supabase > SQL Editor after 002_session_close.sql. Safe to run again.

create table if not exists join_requests (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text,
  member_id uuid references members(id) on delete set null,   -- "this name is me"
  new_name text,                                              -- or a new player
  created_at timestamptz not null default now(),
  unique (group_id, user_id)
);

alter table join_requests enable row level security;
drop policy if exists "see requests" on join_requests;
create policy "see requests" on join_requests for select using (user_id = auth.uid() or is_admin(group_id));
-- Declining (admin) and cancelling (the requester) are plain deletes. Approving goes through approve_request.
drop policy if exists "decline or cancel" on join_requests;
create policy "decline or cancel" on join_requests for delete using (user_id = auth.uid() or is_admin(group_id));
grant select, delete on join_requests to authenticated;

-- Ask to join the group behind an invite code. Returns 'member' if already in, else 'pending'.
create or replace function request_join(p_code text, p_member_id uuid, p_new_name text) returns text
language plpgsql security definer set search_path = public as $$
declare g uuid; n text := nullif(trim(coalesce(p_new_name, '')), '');
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select id into g from groups where invite_code = p_code;
  if g is null then raise exception 'This invite link is wrong or has changed'; end if;
  if exists (select 1 from members where group_id = g and user_id = auth.uid()) then return 'member'; end if;
  if p_member_id is not null then
    if not exists (select 1 from members where id = p_member_id and group_id = g and user_id is null and active) then
      raise exception 'Someone has already claimed this name';
    end if;
    n := null;
  else
    if n is null then raise exception 'Enter a name'; end if;
    if exists (select 1 from members where group_id = g and lower(name) = lower(n)) then
      raise exception 'This name is already in the group – pick it from the list instead';
    end if;
  end if;
  insert into join_requests (group_id, user_id, email, member_id, new_name)
  values (g, auth.uid(), (select email from auth.users where id = auth.uid()), p_member_id, n)
  on conflict (group_id, user_id) do update
    set member_id = excluded.member_id, new_name = excluded.new_name, created_at = now();
  return 'pending';
end $$;

-- The signed-in person's own pending requests, with group names (they cannot read the group yet).
create or replace function my_join_requests() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', r.id, 'group_id', r.group_id, 'group_name', g.name,
    'name', coalesce(m.name, r.new_name), 'created_at', r.created_at) order by r.created_at), '[]'::json)
  from join_requests r join groups g on g.id = r.group_id left join members m on m.id = r.member_id
  where r.user_id = auth.uid()
$$;

-- Admin approves: link the account to the chosen name, or add the new player.
create or replace function approve_request(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r join_requests;
begin
  select * into r from join_requests where id = p_id;
  if r.id is null then raise exception 'This request no longer exists'; end if;
  if not is_admin(r.group_id) then raise exception 'Only an admin can approve requests'; end if;
  if not exists (select 1 from members where group_id = r.group_id and user_id = r.user_id) then
    perform set_config('pb.claiming', 'on', true);
    if r.member_id is not null then
      update members set user_id = r.user_id, active = true where id = r.member_id and group_id = r.group_id and user_id is null;
      if not found then raise exception 'Someone has already claimed this name'; end if;
    else
      if exists (select 1 from members where group_id = r.group_id and lower(name) = lower(r.new_name)) then
        raise exception 'A member called % already exists – decline and ask them to pick that name', r.new_name;
      end if;
      insert into members (group_id, user_id, name) values (r.group_id, r.user_id, r.new_name);
    end if;
  end if;
  delete from join_requests where id = p_id;
end $$;

-- Invite links used to let people in directly; that path is closed now.
drop function if exists claim_member(text, uuid, text);

grant execute on function request_join(text, uuid, text), my_join_requests(), approve_request(uuid) to authenticated;

do $$ begin
  alter publication supabase_realtime add table join_requests;
exception when duplicate_object then null; end $$;

-- ---------- Deleting a session created by mistake ----------
-- Admins can delete any open session (with its matches, attendance and costs).
-- Other members can delete an open session only while it is empty (no players checked in, no matches).
-- Closed sessions must be reopened first.
create or replace function delete_session(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare s sessions;
begin
  select * into s from sessions where id = p_id;
  if s.id is null then raise exception 'This session no longer exists'; end if;
  if not is_member(s.group_id) then raise exception 'You do not have permission to delete this'; end if;
  if s.closed_at is not null then raise exception 'This session is closed – an admin must reopen it first'; end if;
  if not is_admin(s.group_id) and (exists (select 1 from matches where session_id = p_id)
      or exists (select 1 from session_attendees where session_id = p_id)) then
    raise exception 'Only an admin can delete a session that has players or matches';
  end if;
  delete from sessions where id = p_id;   -- attendance, costs and matches go with it
end $$;

grant execute on function delete_session(uuid) to authenticated;

-- ---------- Avatars: each player picks an icon and colour ("icon|colour index") ----------
alter table members add column if not exists avatar text;

-- ---------- Guests: one-off visitors play and pay but stay off the leaderboard ----------
alter table members add column if not exists guest boolean not null default false;

-- Next: run 004_member_guard.sql (only admins change the guest flag).
