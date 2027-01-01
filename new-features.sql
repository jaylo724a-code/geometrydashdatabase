-- GDdatabase: wishlist, live pull feed, daily login streak
-- Run this once: Supabase dashboard > SQL Editor > New query > paste > Run.
-- Safe to run again.

-- ---------- wishlist ----------
create table if not exists public.gd_wishlists (
  user_id   uuid primary key references auth.users (id) on delete cascade,
  player_id text not null,
  card_ids  text[] not null default '{}'
);
create index if not exists gd_wishlists_player on public.gd_wishlists (player_id);

create or replace function public.gd_wishlist(player text)
returns text[]
language sql security definer stable
set search_path = public
as $$
  select coalesce((select w.card_ids from public.gd_wishlists w where w.player_id = player limit 1), '{}')
$$;

create or replace function public.gd_set_wishlist(card_ids text[])
returns void
language plpgsql security definer
set search_path = public, extensions
as $$
declare pid text;
begin
  if auth.uid() is null then return; end if;
  if coalesce(cardinality(card_ids), 0) > 12
     or exists (select 1 from unnest(card_ids) c where c is null or length(c) > 64) then
    raise exception 'BAD_WISHLIST';
  end if;
  pid := to_jsonb(public.gd_state()) ->> 'id';
  if pid is null then raise exception 'NO_PLAYER'; end if;

  insert into public.gd_wishlists as w (user_id, player_id, card_ids)
  values (auth.uid(), pid, coalesce(gd_set_wishlist.card_ids, '{}'))
  on conflict (user_id) do update set card_ids = excluded.card_ids, player_id = excluded.player_id;
end
$$;

-- ---------- live pull feed ----------
create table if not exists public.gd_pulls (
  id        bigint generated always as identity primary key,
  user_id   uuid not null references auth.users (id) on delete cascade,
  player_id text not null,
  name      text not null,
  card_id   text not null,
  card_key  text not null,
  pulled_at timestamptz not null default now(),
  unique (user_id, card_id, card_key)
);

create or replace function public.gd_post_pull(card_id text, card_key text)
returns void
language plpgsql security definer
set search_path = public, extensions
as $$
declare s jsonb;
begin
  if auth.uid() is null then return; end if;

  -- at most one pack's worth per minute
  if (select count(*) from public.gd_pulls p
      where p.user_id = auth.uid() and p.pulled_at > now() - interval '1 minute') >= 5 then
    return;
  end if;

  -- only cards this player really owns can be announced
  s := to_jsonb(public.gd_state());
  if not exists (
    select 1 from jsonb_array_elements(s -> 'inventory') i
    where i ->> 'id' = gd_post_pull.card_id
      and coalesce(i ->> 'key', '|') = gd_post_pull.card_key
  ) then return; end if;

  insert into public.gd_pulls (user_id, player_id, name, card_id, card_key)
  values (auth.uid(), s ->> 'id', coalesce(s -> 'profile' ->> 'name', 'Someone'),
          gd_post_pull.card_id, gd_post_pull.card_key)
  on conflict do nothing;
end
$$;

create or replace function public.gd_feed()
returns table (player_id text, name text, card_id text, card_key text, seconds_ago integer)
language sql security definer stable
set search_path = public
as $$
  select p.player_id, p.name, p.card_id, p.card_key,
         greatest(0, extract(epoch from now() - p.pulled_at))::integer
  from public.gd_pulls p
  order by p.id desc
  limit 40
$$;

-- ---------- daily login streak (days change at midnight UTC) ----------
create table if not exists public.gd_streaks (
  user_id  uuid primary key references auth.users (id) on delete cascade,
  last_day date not null,
  streak   integer not null,
  best     integer not null
);

create or replace function public.gd_streak()
returns json
language plpgsql security definer
set search_path = public
as $$
declare
  today date := (now() at time zone 'utc')::date;
  r public.gd_streaks;
begin
  if auth.uid() is null then return null; end if;

  insert into public.gd_streaks as g (user_id, last_day, streak, best)
  values (auth.uid(), today, 1, 1)
  on conflict (user_id) do update set
    streak = case when g.last_day = today then g.streak
                  when g.last_day = today - 1 then g.streak + 1
                  else 1 end,
    best = greatest(g.best, case when g.last_day = today - 1 then g.streak + 1 else 1 end),
    last_day = today
  returning * into r;

  return json_build_object('streak', r.streak, 'best', r.best);
end
$$;

-- ---------- permissions: tables are only reachable through the functions ----------
alter table public.gd_wishlists enable row level security;
alter table public.gd_pulls     enable row level security;
alter table public.gd_streaks   enable row level security;
revoke all on public.gd_wishlists, public.gd_pulls, public.gd_streaks from anon, authenticated;

revoke all on function public.gd_wishlist(text), public.gd_set_wishlist(text[]),
  public.gd_post_pull(text, text), public.gd_feed(), public.gd_streak() from public, anon;
grant execute on function public.gd_wishlist(text), public.gd_set_wishlist(text[]),
  public.gd_post_pull(text, text), public.gd_feed(), public.gd_streak() to authenticated;

notify pgrst, 'reload schema';
