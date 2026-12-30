create table if not exists public.polls (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  is_open boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.poll_options (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.polls (id) on delete cascade,
  label text not null,
  position integer not null,
  unique (poll_id, position),
  unique (poll_id, id)
);

create table if not exists public.votes (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null,
  option_id uuid not null,
  voter_id uuid not null,
  created_at timestamptz not null default now(),
  constraint votes_poll_id_voter_id_key unique (poll_id, voter_id),
  foreign key (poll_id, option_id)
    references public.poll_options (poll_id, id)
    on delete cascade
);

alter table public.polls enable row level security;
alter table public.poll_options enable row level security;
alter table public.votes enable row level security;

drop policy if exists "Anyone can read open polls" on public.polls;
create policy "Anyone can read open polls"
  on public.polls for select to anon
  using (is_open);

drop policy if exists "Anyone can read options for open polls" on public.poll_options;
create policy "Anyone can read options for open polls"
  on public.poll_options for select to anon
  using (
    exists (
      select 1 from public.polls
      where polls.id = poll_options.poll_id and polls.is_open
    )
  );

drop policy if exists "Anyone can submit one vote per poll and voter id" on public.votes;
create policy "Anyone can submit one vote per poll and voter id"
  on public.votes for insert to anon
  with check (
    exists (
      select 1 from public.polls
      where polls.id = votes.poll_id and polls.is_open
    )
  );

grant select on public.polls, public.poll_options to anon;
grant insert (poll_id, option_id, voter_id) on public.votes to anon;

create or replace function public.get_poll_results(p_poll_id uuid)
returns table (option_id uuid, vote_count bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select options.id, count(votes.id)::bigint
  from public.poll_options as options
  left join public.votes as votes
    on votes.poll_id = options.poll_id
    and votes.option_id = options.id
  where options.poll_id = p_poll_id
    and exists (
      select 1 from public.polls
      where polls.id = options.poll_id and polls.is_open
    )
  group by options.id, options.position
  order by options.position;
$$;

revoke all on function public.get_poll_results(uuid) from public;
grant execute on function public.get_poll_results(uuid) to anon;

-- Example poll. Replace the question, description, and choices before running:
-- with new_poll as (
--   insert into public.polls (title, description)
--   values ('Deine Frage?', 'Optionaler Kontext')
--   returning id
-- )
-- insert into public.poll_options (poll_id, label, position)
-- select new_poll.id, choice.label, choice.position
-- from new_poll
-- cross join (values ('Option 1', 1), ('Option 2', 2)) as choice(label, position);
