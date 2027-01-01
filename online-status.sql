-- GDdatabase: online / last offline status
-- Run this once: Supabase dashboard > SQL Editor > New query > paste > Run.
-- Safe to run again.

create table if not exists public.gd_last_seen (
  user_id   uuid primary key references auth.users (id) on delete cascade,
  player_id text not null,
  seen_at   timestamptz not null default now()
);
create index if not exists gd_last_seen_player on public.gd_last_seen (player_id);

-- nobody reads or writes the table directly, only through the two functions below
alter table public.gd_last_seen enable row level security;
revoke all on public.gd_last_seen from anon, authenticated;

-- "I'm here": the game calls this every 30 seconds for the signed-in player
create or replace function public.gd_ping()
returns void
language plpgsql security definer
set search_path = public, extensions
as $$
declare pid text;
begin
  if auth.uid() is null then return; end if;

  update public.gd_last_seen set seen_at = now() where user_id = auth.uid();
  if found then return; end if;

  -- first visit: look up this account's player id (the same one the game uses)
  pid := to_jsonb(public.gd_state()) ->> 'id';
  if pid is null then return; end if;

  insert into public.gd_last_seen (user_id, player_id)
  values (auth.uid(), pid)
  on conflict (user_id) do update set seen_at = now();
end
$$;

-- how many seconds ago each of these players was last seen
create or replace function public.gd_presence(player_ids text[])
returns table (player_id text, seconds_ago integer)
language sql security definer stable
set search_path = public
as $$
  select s.player_id,
         greatest(0, extract(epoch from now() - max(s.seen_at)))::integer
  from public.gd_last_seen s
  where s.player_id = any (player_ids)
  group by s.player_id
$$;

revoke all on function public.gd_ping() from public, anon;
revoke all on function public.gd_presence(text[]) from public, anon;
grant execute on function public.gd_ping() to authenticated;
grant execute on function public.gd_presence(text[]) to authenticated;

notify pgrst, 'reload schema';
