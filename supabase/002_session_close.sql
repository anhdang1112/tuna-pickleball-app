-- Closing a session. Run once in Supabase > SQL Editor after schema.sql.
-- Once closed_at is set, nobody can change the session, its attendance, costs or matches.
-- The admin or the court booker closes it; only an admin can reopen it.
-- Work done from the SQL editor itself (no signed-in user) is not blocked.

alter table sessions
  add column if not exists closed_at timestamptz,
  add column if not exists closed_by uuid references members(id) on delete set null;

create or replace function session_is_closed(sid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select closed_at is not null from sessions where id = sid), false)
$$;

create or replace function guard_session() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return coalesce(new, old); end if;
  if tg_op = 'DELETE' then
    if old.closed_at is not null then raise exception 'This session is closed and cannot be deleted'; end if;
    return old;
  end if;
  if old.closed_at is not null then
    if new.closed_at is not null then raise exception 'This session is closed and cannot be changed'; end if;
    if not is_admin(old.group_id) then raise exception 'Only an admin can reopen a closed session'; end if;
    new.closed_by := null;
  elsif new.closed_at is not null then
    if not (is_admin(old.group_id) or is_booker(old.id)) then
      raise exception 'Only an admin or the court booker can close a session';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists guard_session on sessions;
create trigger guard_session before update or delete on sessions
  for each row execute function guard_session();

-- Attendance, costs and matches of a closed session are read-only.
create or replace function guard_closed_child() returns trigger
language plpgsql security definer set search_path = public as $$
declare sid_old uuid; sid_new uuid;
begin
  if auth.uid() is null then return coalesce(new, old); end if;
  if tg_table_name = 'match_players' then
    if tg_op <> 'INSERT' then select session_id into sid_old from matches where id = old.match_id; end if;
    if tg_op <> 'DELETE' then select session_id into sid_new from matches where id = new.match_id; end if;
  else
    if tg_op <> 'INSERT' then sid_old := old.session_id; end if;
    if tg_op <> 'DELETE' then sid_new := new.session_id; end if;
  end if;
  if session_is_closed(sid_old) or session_is_closed(sid_new) then
    raise exception 'This session is closed and cannot be changed';
  end if;
  return coalesce(new, old);
end $$;

drop trigger if exists guard_closed on session_attendees;
create trigger guard_closed before insert or update or delete on session_attendees
  for each row execute function guard_closed_child();
drop trigger if exists guard_closed on expenses;
create trigger guard_closed before insert or update or delete on expenses
  for each row execute function guard_closed_child();
drop trigger if exists guard_closed on matches;
create trigger guard_closed before insert or update or delete on matches
  for each row execute function guard_closed_child();
drop trigger if exists guard_closed on match_players;
create trigger guard_closed before insert or update or delete on match_players
  for each row execute function guard_closed_child();

grant execute on function session_is_closed(uuid) to authenticated;

-- Next: run 003_requests_and_delete.sql (join requests, deleting a session).
