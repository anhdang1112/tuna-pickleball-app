-- 004: only admins may change who is a guest (a member editing their own profile cannot).
-- Run once in the Supabase SQL editor after 003.
create or replace function guard_member_update() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('pb.claiming', true), '') <> 'on' and not is_admin(old.group_id) then
    new.role := old.role; new.user_id := old.user_id; new.group_id := old.group_id;
    new.level := old.level; new.active := old.active; new.guest := old.guest;
  end if;
  return new;
end $$;
