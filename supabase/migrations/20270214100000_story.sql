-- 원정 이야기. 켜는 값은 story.on이고 지역도 열려 있어야 한다.
-- 20270211100000의 talk_maps가 먼저 있어야 한다. 플레이 기록은 끄거나 다시 넣어도 남는다.
insert into public.content_settings (key,value,min_value,max_value,note)
values ('story.on',0,0,1,'원정 이야기와 지역 인물, 쉼터 이야기') on conflict (key) do nothing;

create table if not exists public.content_story_scenes (
  id text primary key,
  section text not null check (section in ('chapters','meets','between')),
  series text not null,
  seq integer not null,
  sort integer not null,
  region text not null references public.content_plain_regions(id),
  cue text not null check (cue in ('begin','rest','boss','won','night','later')),
  requires text,
  title text not null,
  slot text not null,
  backdrop text not null,
  fact text not null,
  script jsonb not null check (jsonb_typeof(script)='array'),
  enabled boolean not null default true,
  unique (series, seq)
);

create table if not exists public.player_story_scenes (
  player uuid not null references public.profiles(id) on delete cascade,
  scene text not null references public.content_story_scenes(id),
  companion text not null,
  moment text not null,
  voyage uuid,
  started_at timestamptz not null default now(),
  seen_at timestamptz,
  picks jsonb not null default '{}' check (jsonb_typeof(picks)='object'),
  primary key(player,scene)
);
alter table public.content_story_scenes add column if not exists job text;
alter table public.player_story_scenes add column if not exists given_name text;

alter table public.content_story_scenes enable row level security;
alter table public.player_story_scenes enable row level security;
revoke all on public.content_story_scenes, public.player_story_scenes from public,anon,authenticated;

alter table public.content_trip_tales drop constraint if exists content_trip_tales_seq_check;
alter table public.content_trip_tales add constraint content_trip_tales_seq_check check (seq between 1 and 32);
alter table public.content_trip_tales add column if not exists story boolean not null default false;
