// Single source of truth for the database tables. The site creates them automatically on first start.
export const SCHEMA = `
create table if not exists users (id text primary key default gen_random_uuid()::text, role text not null check (role in ('admin','teacher','parent')), name text not null, phone text not null default '', code_hash text not null unique, active boolean not null default true);
create table if not exists classes (id text primary key default gen_random_uuid()::text, name text not null unique, sort integer not null default 0);
create table if not exists subjects (id text primary key default gen_random_uuid()::text, name text not null unique);
create table if not exists class_subjects (id text primary key default gen_random_uuid()::text, class_id text not null, subject_id text not null);
create table if not exists students (id text primary key default gen_random_uuid()::text, adm_no text not null unique, name text not null, gender text not null, class_id text not null, parent_id text not null, active boolean not null default true);
create table if not exists student_subjects (id text primary key default gen_random_uuid()::text, student_id text not null, subject_id text not null);
create table if not exists teacher_assign (id text primary key default gen_random_uuid()::text, teacher_id text not null, class_id text not null, subject_id text not null);
create table if not exists form_teachers (id text primary key default gen_random_uuid()::text, class_id text not null unique, teacher_id text not null);
create table if not exists terms (id text primary key default gen_random_uuid()::text, label text not null, current boolean not null default false, seq double precision not null default 0);
create table if not exists scores (id text primary key default gen_random_uuid()::text, term_id text not null, student_id text not null, subject_id text not null, t1 integer, t2 integer, t3 integer, exam integer, absent boolean not null default false, unique (term_id, student_id, subject_id));
create table if not exists submissions (id text primary key default gen_random_uuid()::text, term_id text not null, class_id text not null, subject_id text not null, submitted boolean not null default false, requested boolean not null default false, unique (term_id, class_id, subject_id));
create table if not exists ratings (id text primary key default gen_random_uuid()::text, term_id text not null, student_id text not null, traits text not null default '', comment text not null default '', unique (term_id, student_id));
create table if not exists fees (id text primary key default gen_random_uuid()::text, term_id text not null, student_id text not null, paid boolean not null default false, unique (term_id, student_id));
create table if not exists news (id text primary key default gen_random_uuid()::text, title text not null, body text not null default '', at double precision not null);
create table if not exists login_attempts (id text primary key default gen_random_uuid()::text, ip text not null, at double precision not null);
create index if not exists login_attempts_ip on login_attempts (ip);
create table if not exists settings (id text primary key, value text not null default '');
`;

export const V2 = [
  "alter table classes add column if not exists level integer not null default 0",
  "alter table classes add column if not exists arm text not null default ''",
  "alter table classes add column if not exists stream text not null default ''",
  "alter table classes add column if not exists active boolean not null default true",
  "alter table subjects add column if not exists active boolean not null default true",
  "alter table students add column if not exists status text not null default 'active'",
  "create table if not exists enrolments (id text primary key default gen_random_uuid()::text, term_id text not null, student_id text not null, class_id text not null, unique (term_id, student_id))",
];
