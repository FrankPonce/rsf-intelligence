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
create index if not exists claim_org on claim(org_id) where current;
create index if not exists edge_org on edge(org_id, step);
`;
