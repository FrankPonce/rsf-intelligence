export const SCHEMA = /* sql */ `
create table if not exists source(
  id text primary key, title text not null, kind text not null, audience text not null, handling text not null,
  digest text not null, checked_at timestamptz not null default now());
create table if not exists import_run(
  id serial primary key, at timestamptz not null default now(), actor text not null, digest text not null,
  added int not null, changed int not null, unchanged int not null, problems jsonb not null);
create table if not exists org(
  id text primary key, name text not null, kind text not null, cohort text not null, website text,
  place text, lat double precision, lng double precision, focus jsonb not null default '[]', need text, decision text,
  source_id text references source(id), cell text);
create table if not exists claim(
  id text not null, revision int not null, org_id text not null references org(id), field text not null, text text not null,
  urls jsonb not null default '[]', source_id text not null references source(id), cell text not null, audience text not null,
  current boolean not null default true, at timestamptz not null default now(), primary key(id, revision));
create table if not exists clearance(
  id serial primary key, claim_id text not null, revision int not null, excerpt text not null, by_name text not null, at timestamptz not null default now());
create table if not exists rating(
  org_id text not null references org(id), criterion text not null, value text not null, revision int not null,
  current boolean not null default true, at timestamptz not null default now(), primary key(org_id, criterion, revision));
create table if not exists gate(
  id text primary key, org_id text not null references org(id), rule text not null, state text not null,
  origin text not null default 'import', basis text not null, cell text not null, checked_at timestamptz not null default now());
create table if not exists amount(
  id text primary key, org_id text not null references org(id), kind text not null, label text not null, min int, max int, cell text not null);
create table if not exists person(
  id text primary key, org_id text not null references org(id), name text not null, title text not null, channel text,
  why text not null, url text, cell text not null, status text not null default 'listed', ord int not null default 0);
create table if not exists edge(
  id text primary key, org_id text not null references org(id), step int not null, from_node text not null, verb text not null, to_node text not null,
  state text not null, note text not null default '', origin text not null default 'import', cell text not null);
create table if not exists offer(
  id text primary key, event_id text not null references org(id), label text not null, kind text not null, price int not null,
  includes text not null, year int not null, cell text not null);
create table if not exists key_date(
  id text primary key, org_id text references org(id), label text not null, day date not null, kind text not null, cell text not null);
create table if not exists question(
  id text primary key, org_id text not null references org(id), kind text not null, target text, text text not null, why text not null,
  status text not null default 'open', answer jsonb, answered_by text, visibility text, answered_at timestamptz);
create table if not exists action(
  id text primary key, org_id text not null references org(id), text text not null, ask text not null default '', caution text not null default '',
  owner text, due date, status text not null default 'open', updated_at timestamptz not null default now());
create table if not exists shortlist(
  revision int primary key, at timestamptz not null default now(), actor text not null, note text not null, rows jsonb not null, warnings jsonb not null);
create table if not exists draft(
  id text primary key, org_id text not null references org(id), format text not null, audience text not null, revision int not null,
  sections jsonb not null, missing jsonb not null, updated_at timestamptz not null default now());
create table if not exists draft_revision(draft_id text not null, revision int not null, sections jsonb not null, actor text not null, at timestamptz not null default now(), primary key(draft_id, revision));
create table if not exists export(
  id text primary key, subject text not null, format text not null, revision int not null, digest text not null, file text not null,
  audience text not null, wip boolean not null, snapshot jsonb not null, at timestamptz not null default now());
create table if not exists peer_cell(peer text not null, category text not null, text text not null, cell text not null, ord int not null, primary key(peer, category));
create table if not exists metric(id text primary key, org text not null, year int not null, label text not null, value int not null, source text not null);
create table if not exists process_note(label text primary key, text text not null, cell text not null, ord int not null);
create table if not exists attestation(requirement text primary key, by_name text not null, link text, at timestamptz not null default now());
create table if not exists audit(id serial primary key, at timestamptz not null default now(), actor text not null, kind text not null, subject text not null, summary text not null, before jsonb, after jsonb);
create table if not exists cycle(
  id text primary key, name text not null, purpose text not null, geography text not null, focus text not null, as_of date not null default current_date,
  call_cap int not null, minute_cap int not null, cost_cap_cents int not null default 0, rubric jsonb not null, status text not null default 'active',
  created_at timestamptz not null default now(), closed_at timestamptz);
create table if not exists pass(
  cycle_id text not null references cycle(id), n int not null, state text not null default 'running', calls int not null default 0, ms int not null default 0, cost_cents int not null default 0,
  candidates int not null default 0, findings int not null default 0, before jsonb, after jsonb, stop_reason text, started_at timestamptz not null default now(), ended_at timestamptz, primary key(cycle_id, n));
create table if not exists job(
  id text primary key, cycle_id text not null references cycle(id), pass int not null, kind text not null, label text not null, input jsonb not null, priority int not null,
  state text not null default 'queued', attempts int not null default 0, lease_until timestamptz, not_before timestamptz, result text, created_at timestamptz not null default now(), ended_at timestamptz);
create table if not exists search(
  id serial primary key, cycle_id text references cycle(id), job_id text, strategy text not null, provider text not null, query text not null, url text, state text not null,
  found int not null default 0, items jsonb not null default '[]', note text not null default '', by_name text not null, at timestamptz not null default now());
create table if not exists candidate(
  id text primary key, cycle_id text references cycle(id), name text not null, program text, ein text, domain text, place text, url text, strategy text not null, search_id int references search(id),
  why text not null default '', state text not null default 'new', reason text, twin text, org_id text references org(id), at timestamptz not null default now());
create table if not exists page(
  url text primary key, digest text, checked_at timestamptz not null default now(), changed_at timestamptz, state text not null, note text not null default '');
create table if not exists finding(
  id text primary key, org_id text not null references org(id), cycle_id text, pass int, kind text not null, quote text not null, url text not null, state text not null default 'new',
  used_as text, by_name text, at timestamptz not null default now(), decided_at timestamptz);
create table if not exists snapshot(id serial primary key, name text not null, at timestamptz not null default now(), actor text not null, data jsonb not null);
create table if not exists need(
  id text primary key, title text not null, purpose text not null, amount int not null, uses text not null, people text not null default '', place text not null default '', needed_by date, hours int,
  outcome text not null default '', by_name text not null, updated_at timestamptz not null default now(), closed boolean not null default false);
create table if not exists concept(
  id text primary key, org_id text not null references org(id), need_id text not null references need(id), kind text not null, plan jsonb not null, decision text not null, reason text not null, by_name text not null, at timestamptz not null default now());
create table if not exists interaction(
  id serial primary key, org_id text not null references org(id), person text, kind text not null, day date not null, by_name text not null, note text not null, outcome text, amount int, at timestamptz not null default now());
create table if not exists comparable(
  name text primary key, place text not null, mission text not null, revenue text not null, role text not null, why text not null, question text not null default '', url text not null, picked boolean not null default false, by_name text not null, at timestamptz not null default now());
create table if not exists practice(
  id text primary key, who text not null, workflow text not null, problem text not null, result text not null, needs text not null, relevance text not null, unmeasured text not null, basis text not null, url text not null, by_name text not null, at timestamptz not null default now());
create table if not exists writing(key text primary key, body text not null, author text not null, revision int not null, at timestamptz not null default now());
create table if not exists writing_revision(key text not null, revision int not null, body text not null, author text not null, at timestamptz not null default now(), primary key(key, revision));
alter table rating add column if not exists origin text not null default 'import';
alter table rating add column if not exists reason text;
alter table amount add column if not exists origin text not null default 'import';
alter table person add column if not exists origin text not null default 'import';
alter table key_date add column if not exists origin text not null default 'import';
alter table attestation add column if not exists link_state text;
alter table attestation add column if not exists link_checked timestamptz;
alter table org add column if not exists merged_into text;
alter table claim add column if not exists stale text;
alter table gate add column if not exists how text;
alter table gate add column if not exists day date;
alter table gate add column if not exists edge text;
alter table gate add column if not exists whole boolean;
alter table gate add column if not exists step text;
alter table claim add column if not exists origin text not null default 'import';
alter table claim add column if not exists base text;
alter table claim add column if not exists src text;
alter table gate add column if not exists src text;
alter table gate add column if not exists sure boolean;
alter table amount add column if not exists src text;
alter table key_date add column if not exists src text;
alter table person add column if not exists src text;
alter table candidate add column if not exists src text;
alter table page add column if not exists facts text;
alter table cycle add column if not exists kind text not null default 'round';
alter table cycle add column if not exists auto boolean not null default false;
create table if not exists award(
  id text primary key, recipient text not null, funder text not null, amount int, year int, purpose text not null default '', url text not null, by_name text not null,
  org_id text references org(id), candidate_id text, src text, at timestamptz not null default now());
create table if not exists photo(
  person_id text primary key, org_id text not null references org(id), jpg text, page_url text not null, image_url text, proof text not null, state text not null, by_name text not null, at timestamptz not null default now());
create table if not exists doc(
  id text primary key, name text not null, ext text not null, size int not null, passages jsonb not null, tables jsonb not null, confidential boolean not null default false, keep_until date,
  by_name text not null, at timestamptz not null default now(), replaced_by text);
create table if not exists merge(id serial primary key, from_id text not null references org(id), to_id text not null references org(id), moved jsonb not null, reason text not null, by_name text not null, at timestamptz not null default now(), undone_at timestamptz);
create table if not exists schedule(
  id int primary key check(id=1), on_rounds boolean not null default false, on_dates boolean not null default false, every_days int not null default 90, refresh_days int not null default 7,
  calls int not null default 80, minutes int not null default 30, geography text not null default '', focus text not null default '', next_round timestamptz, next_dates timestamptz, note text not null default '', by_name text not null default '');
create table if not exists letter(
  org_id text primary key references org(id), to_name text, to_role text, to_email text, subject text not null, body text not null, why text not null default '',
  facts jsonb not null default '[]', model text, by_name text not null, at timestamptz not null default now());
alter table letter add column if not exists pin jsonb;
alter table draft add column if not exists pin text;
create table if not exists opinion(id text primary key, title text not null, marks jsonb not null, result text, note text not null default '', by_name text not null, at timestamptz not null default now());
alter table opinion add column if not exists tags jsonb;
create table if not exists intel(id text primary key, at timestamptz not null, data jsonb not null);
create table if not exists find(key text primary key, state text not null, org_id text, reason text not null default '', by_name text not null, at timestamptz not null default now());
create index if not exists job_next on job(cycle_id, state, priority);
create index if not exists search_cycle on search(cycle_id, id);
create index if not exists claim_org on claim(org_id) where current;
create index if not exists edge_org on edge(org_id, step);
`;
