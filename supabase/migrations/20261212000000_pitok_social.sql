-- PiTok social features: profile details, likes, comments, and tips.
-- Run once in the Supabase SQL editor for the project this app uses.
-- Assumes public.videos.id is a uuid (the default for gen_random_uuid()).

alter table public.profiles
  add column if not exists display_name text check (char_length(display_name) <= 30),
  add column if not exists bio text check (char_length(bio) <= 160);

alter table public.videos
  add column if not exists like_count integer not null default 0,
  add column if not exists comment_count integer not null default 0;

create table if not exists public.video_likes (
  video_id uuid not null references public.videos (id) on delete cascade,
  pi_uid text not null,
  created_at timestamptz not null default now(),
  primary key (video_id, pi_uid)
);

create table if not exists public.video_comments (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.videos (id) on delete cascade,
  pi_uid text not null,
  username text not null,
  body text not null check (char_length(body) between 1 and 300),
  created_at timestamptz not null default now()
);

create index if not exists video_comments_video_created_idx
  on public.video_comments (video_id, created_at desc);

create table if not exists public.tips (
  payment_id text primary key,
  video_id uuid not null references public.videos (id) on delete cascade,
  from_pi_uid text not null,
  amount numeric not null check (amount > 0),
  created_at timestamptz not null default now()
);

alter table public.video_likes enable row level security;
alter table public.video_comments enable row level security;
alter table public.tips enable row level security;

create or replace function public.count_video_likes()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update public.videos set like_count = like_count + 1 where id = new.video_id;
  else
    update public.videos set like_count = greatest(like_count - 1, 0) where id = old.video_id;
  end if;
  return null;
end;
$$;

drop trigger if exists video_likes_count on public.video_likes;
create trigger video_likes_count
  after insert or delete on public.video_likes
  for each row execute function public.count_video_likes();

create or replace function public.count_video_comments()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  update public.videos set comment_count = comment_count + 1 where id = new.video_id;
  return null;
end;
$$;

drop trigger if exists video_comments_count on public.video_comments;
create trigger video_comments_count
  after insert on public.video_comments
  for each row execute function public.count_video_comments();
