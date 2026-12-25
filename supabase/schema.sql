-- ════════════════════════════════════════════════════════════════════
-- IEEE CIS Student Branch — Supabase schema
-- Run in the Supabase SQL editor (or `supabase db push`). Safe to run again after an update.
-- Tables: events, participants, registrations
-- Anonymous visitors never touch participants/registrations directly:
-- they go through SECURITY DEFINER functions that enforce the rules.
-- ════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;
create extension if not exists citext;

-- ─────────────── events ───────────────
create table if not exists public.events (
  id            text primary key,
  slug          text not null unique,
  title         text not null,
  tagline       text not null default '',
  description   text not null default '',
  category      text not null check (category in ('Workshop', 'Hackathon', 'Tech Talk', 'Competition')),
  status        text not null default 'upcoming' check (status in ('upcoming', 'past')),
  starts_at     timestamptz not null,
  ends_at       timestamptz not null,
  venue         text not null,
  capacity      integer not null check (capacity > 0),
  seats_taken   integer not null default 0 check (seats_taken >= 0), -- offline / walk-in baseline
  tags          text[] not null default '{}',
  participation_type text not null default 'single' check (participation_type in ('single', 'team')),
  team_min_size integer,
  team_max_size integer,
  cover_seed    integer not null default 1,
  cover_image   text,
  art           text check (art is null or art in ('forge', 'membership', 'evolution', 'vision', 'diffusion', 'swarm', 'ridge')),
  featured      boolean not null default false,
  recap         text,
  attendance    integer,
  speakers      jsonb,
  gallery       jsonb,
  resources     jsonb,
  created_at    timestamptz not null default now(),
  constraint events_time_order check (ends_at >= starts_at)
);
-- For databases made before events had their own artwork or team settings:
alter table public.events add column if not exists art text
  check (art is null or art in ('forge', 'membership', 'evolution', 'vision', 'diffusion', 'swarm', 'ridge'));
alter table public.events add column if not exists participation_type text not null default 'single'
  check (participation_type in ('single', 'team'));
alter table public.events add column if not exists team_min_size integer;
alter table public.events add column if not exists team_max_size integer;

-- ─────────────── participants ───────────────
create table if not exists public.participants (
  id          uuid primary key default gen_random_uuid(),
  email       citext not null unique,
  full_name   text not null check (char_length(full_name) between 2 and 80),
  usn         text not null check (usn ~ '^[A-Z0-9]{6,14}$'),
  branch      text not null check (branch in ('CSE','AIDS','CSD','ISE','AIML','ECE','EEE','ME','CIVIL','Other')),
  year        smallint not null check (year between 1 and 4),
  phone       text not null check (phone ~ '^[6-9][0-9]{9}$'),
  ieee_id     text check (ieee_id is null or ieee_id ~ '^[0-9]{8,9}$'),
  saved_team  jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.participants add column if not exists saved_team jsonb;
alter table public.participants drop constraint if exists participants_branch_check;
alter table public.participants add constraint participants_branch_check
  check (branch in ('CSE','AIDS','CSD','ISE','AIML','ECE','EEE','ME','CIVIL','Other'));
create index if not exists participants_usn_idx on public.participants (usn);

-- ─────────────── registrations ───────────────
create table if not exists public.registrations (
  id              uuid primary key default gen_random_uuid(),
  event_id        text not null references public.events (id) on delete cascade,
  participant_id  uuid not null references public.participants (id) on delete cascade,
  ticket_code     text not null unique check (ticket_code ~ '^CIS-[0-9]{4}-[A-Z0-9]{4}$'),
  status          text not null default 'confirmed' check (status in ('confirmed', 'cancelled', 'attended')),
  team            jsonb,
  created_at      timestamptz not null default now(),
  constraint registrations_one_per_event unique (event_id, participant_id)
);
alter table public.registrations add column if not exists team jsonb;
create index if not exists registrations_participant_idx on public.registrations (participant_id);

-- Public storage bucket for Webmaster-uploaded event photos
insert into storage.buckets (id, name, public)
values ('event-photos', 'event-photos', true)
on conflict (id) do nothing;

drop policy if exists "event photos are public" on storage.objects;
create policy "event photos are public" on storage.objects
  for select to anon, authenticated using (bucket_id = 'event-photos');

-- Live seat counts (runs as owner so anon can read counts without reading registrations)
drop view if exists public.events_with_seats;
create view public.events_with_seats as
select e.id, e.slug, e.title, e.tagline, e.description, e.category, e.status, e.starts_at, e.ends_at,
       e.venue, e.capacity,
       least(e.capacity, e.seats_taken + coalesce(r.n, 0))::int as seats_taken,
       e.tags, e.participation_type, e.team_min_size, e.team_max_size,
       e.cover_seed, e.cover_image, e.art, e.featured, e.recap, e.attendance,
       e.speakers, e.gallery, e.resources
from public.events e
left join (
  select event_id, count(*) as n from public.registrations where status = 'confirmed' group by event_id
) r on r.event_id = e.id;

-- ════════════════ Row Level Security ════════════════
alter table public.events        enable row level security;
alter table public.participants  enable row level security;
alter table public.registrations enable row level security;

-- Events are public to read; writes only via service role / dashboard.
drop policy if exists "events are public" on public.events;
create policy "events are public" on public.events for select to anon, authenticated using (true);

-- Signed-in (magic link) users can read and update only their own profile.
drop policy if exists "read own profile" on public.participants;
create policy "read own profile" on public.participants for select to authenticated
  using (email = (auth.jwt() ->> 'email'));
drop policy if exists "update own profile" on public.participants;
create policy "update own profile" on public.participants for update to authenticated
  using (email = (auth.jwt() ->> 'email')) with check (email = (auth.jwt() ->> 'email'));

-- Signed-in users can read their own registrations.
drop policy if exists "read own registrations" on public.registrations;
create policy "read own registrations" on public.registrations for select to authenticated
  using (participant_id in (select id from public.participants where email = (auth.jwt() ->> 'email')));

revoke all on public.participants, public.registrations from anon;
grant select on public.events, public.events_with_seats to anon, authenticated;

-- ════════════════ RPC functions (email-first flows) ════════════════

-- Step 1 of registration: look up a returning participant. Phone is masked.
drop function if exists public.lookup_participant(text);
create or replace function public.lookup_participant(p_email text)
returns table (id uuid, email text, full_name text, usn text, branch text, year smallint,
               phone text, ieee_id text, saved_team jsonb, created_at timestamptz)
language sql security definer set search_path = public as $$
  select p.id, p.email::text, p.full_name, p.usn, p.branch, p.year,
         '••••••' || right(p.phone, 4), p.ieee_id, p.saved_team, p.created_at
  from participants p where p.email = lower(trim(p_email))::citext;
$$;

-- Create or update a profile. A masked phone ('••••…') keeps the stored number.
drop function if exists public.upsert_participant(text,text,text,text,int,text,text);
drop function if exists public.upsert_participant(text,text,text,text,int,text,text,jsonb);
create or replace function public.upsert_participant(
  p_email text, p_full_name text, p_usn text, p_branch text, p_year int, p_phone text,
  p_ieee_id text default null, p_saved_team jsonb default null)
returns table (id uuid, email text, full_name text, usn text, branch text, year smallint,
               phone text, ieee_id text, saved_team jsonb, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  if p_phone like '%•%' and not exists (select 1 from participants where participants.email = lower(trim(p_email))::citext) then
    raise exception 'A 10-digit phone number is required';
  end if;
  insert into participants as t (email, full_name, usn, branch, year, phone, ieee_id, saved_team)
  values (lower(trim(p_email)), trim(p_full_name), upper(trim(p_usn)), p_branch, p_year,
          case when p_phone like '%•%' then '6000000000' else p_phone end, nullif(p_ieee_id, ''), p_saved_team)
  -- (the placeholder above is never stored: a masked phone only reaches here for existing rows, where ON CONFLICT keeps t.phone)
  on conflict (email) do update set
    full_name = excluded.full_name, usn = excluded.usn, branch = excluded.branch, year = excluded.year,
    phone = case when p_phone like '%•%' then t.phone else excluded.phone end,
    ieee_id = excluded.ieee_id,
    saved_team = coalesce(excluded.saved_team, t.saved_team),
    updated_at = now();
  return query select * from lookup_participant(p_email);
end;
$$;

-- Register an existing participant for an upcoming event. Prevents duplicates and overbooking.
drop function if exists public.register_for_event(text,text);
drop function if exists public.register_for_event(text,text,jsonb);
create or replace function public.register_for_event(p_event_id text, p_email text, p_team jsonb default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_participant participants%rowtype;
  v_event events%rowtype;
  v_taken int;
  v_code text;
  v_existing registrations%rowtype;
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  select * into v_participant from participants where email = lower(trim(p_email))::citext;
  select * into v_event from events where id = p_event_id and status = 'upcoming' for update;
  if v_participant.id is null or v_event.id is null then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  select * into v_existing from registrations where event_id = p_event_id and participant_id = v_participant.id;
  if v_existing.id is not null and v_existing.status = 'confirmed' then
    return jsonb_build_object('ok', false, 'reason', 'duplicate', 'ticket_code', v_existing.ticket_code);
  end if;

  select v_event.seats_taken + count(*) into v_taken from registrations
   where event_id = p_event_id and status = 'confirmed';
  if v_taken >= v_event.capacity then
    return jsonb_build_object('ok', false, 'reason', 'full');
  end if;

  loop
    v_code := 'CIS-' || extract(year from v_event.starts_at)::int || '-' ||
      (select string_agg(substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1), '')
         from generate_series(1, 4));
    exit when not exists (select 1 from registrations where ticket_code = v_code);
  end loop;

  if v_existing.id is not null then
    update registrations set status = 'confirmed', ticket_code = v_code, team = p_team, created_at = now() where id = v_existing.id;
  else
    insert into registrations (event_id, participant_id, ticket_code, team) values (p_event_id, v_participant.id, v_code, p_team);
  end if;
  return jsonb_build_object('ok', true, 'ticket_code', v_code);
end;
$$;

-- All non-cancelled tickets for an email, with event + participant embedded.
drop function if exists public.list_my_registrations(text);
create or replace function public.list_my_registrations(p_email text)
returns table (id uuid, event_id text, participant_id uuid, ticket_code text, status text,
               team jsonb, created_at timestamptz, event jsonb, participant jsonb)
language sql security definer set search_path = public as $$
  select r.id, r.event_id, r.participant_id, r.ticket_code, r.status, r.team, r.created_at,
         to_jsonb(e.*) as event,
         jsonb_build_object('id', p.id, 'email', p.email, 'full_name', p.full_name, 'usn', p.usn,
           'branch', p.branch, 'year', p.year, 'phone', '••••••' || right(p.phone, 4),
           'ieee_id', p.ieee_id, 'saved_team', p.saved_team, 'created_at', p.created_at) as participant
  from registrations r
  join participants p on p.id = r.participant_id
  join events_with_seats e on e.id = r.event_id
  where p.email = lower(trim(p_email))::citext and r.status <> 'cancelled'
  order by e.starts_at;
$$;

create or replace function public.cancel_registration(p_ticket_code text, p_email text)
returns boolean
language plpgsql security definer set search_path = public as $$
begin
  update registrations r set status = 'cancelled'
   from participants p
  where r.participant_id = p.id and r.ticket_code = p_ticket_code
    and p.email = lower(trim(p_email))::citext and r.status = 'confirmed';
  return found;
end;
$$;

revoke all on function public.lookup_participant(text), public.upsert_participant(text,text,text,text,int,text,text,jsonb),
  public.register_for_event(text,text,jsonb), public.list_my_registrations(text), public.cancel_registration(text,text) from public;
grant execute on function public.lookup_participant(text), public.upsert_participant(text,text,text,text,int,text,text,jsonb),
  public.register_for_event(text,text,jsonb), public.list_my_registrations(text), public.cancel_registration(text,text)
  to anon, authenticated;
