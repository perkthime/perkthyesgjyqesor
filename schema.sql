-- Ekzekutoje në Supabase > SQL Editor, pastaj seed_testet.sql
create extension if not exists pgcrypto;

create table if not exists tests(id text primary key, title text not null, duration_min int default 45, points_per_item int default 5, exercises jsonb not null);
create table if not exists answer_keys(test_id text primary key references tests(id) on delete cascade, key jsonb not null);   -- pa politikë: vetëm funksioni i serverit e lexon
create table if not exists groups(id text primary key, title text not null, test_id text references tests(id), code_hash text not null, active boolean default true, show_result boolean default true);
create table if not exists grade_scale(min_pct numeric primary key, grade int not null);
create table if not exists admins(email text primary key);
create table if not exists submissions(
  id uuid primary key default gen_random_uuid(),
  group_id text references groups(id) not null,
  first_name text not null, last_name text not null, student_key text not null,
  answers jsonb not null, detail jsonb not null,           -- detail: [{id,q,given,correct,pts,max}]
  points numeric not null, max_points numeric not null,
  allow_resubmit boolean default false, note text,
  submitted_at timestamptz default now(), reviewed_at timestamptz,
  unique(group_id, student_key));

-- SHKALLA E NOTAVE: konfirmo ose ndrysho (min % -> nota)
insert into grade_scale values (90,5),(75,4),(60,3),(50,2),(0,1) on conflict do nothing;

create or replace function is_admin() returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from admins where lower(email)=lower(coalesce(auth.jwt()->>'email',''))) $$;

create or replace view results with (security_invoker=true) as
select s.*, round(100.0*s.points/nullif(s.max_points,0),1) as pct,
  (select g.grade from grade_scale g where 100.0*s.points/nullif(s.max_points,0) >= g.min_pct order by g.min_pct desc limit 1) as grade
from submissions s;

alter table tests enable row level security; alter table answer_keys enable row level security;
alter table groups enable row level security; alter table grade_scale enable row level security;
alter table admins enable row level security; alter table submissions enable row level security;
create policy adm_tests on tests for select using (is_admin());
create policy adm_groups on groups for all using (is_admin()) with check (is_admin());
create policy adm_scale on grade_scale for all using (is_admin()) with check (is_admin());
create policy adm_sub_sel on submissions for select using (is_admin());
create policy adm_sub_upd on submissions for update using (is_admin()) with check (is_admin());
create policy adm_sub_del on submissions for delete using (is_admin());
-- answer_keys dhe admins: pa politika => të padukshme për shfletuesin. Nxënësit nuk kanë asnjë qasje të drejtpërdrejtë.

-- Shto veten si mësues (ndrysho email-in):
-- insert into admins values ('email@yt.com');
-- Ndrysho kodin e një grupi:
-- update groups set code_hash=encode(digest(upper('KODI-IM-A'),'sha256'),'hex') where id='A';
