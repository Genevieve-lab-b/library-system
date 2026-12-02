-- Library Book Lending System - schema.sql
-- Run this once in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run

-- 1. PROFILES: one row per logged-in user, holds their role
create table profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  role         text not null default 'member' check (role in ('librarian', 'member')),
  email        text not null default '',
  full_name    text not null default '',
  phone_number text not null default '',
  is_active    boolean not null default true,
  created_at   timestamptz not null default now()
);

-- Automatically create a 'member' profile when someone signs up
create function handle_new_user() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  phone_number text;
begin
  phone_number := coalesce(nullif(trim(new.raw_user_meta_data ->> 'phone_number'), ''), '');
  if phone_number !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'Phone number must include country code in international format (example: +250788123456).'
      using errcode = '23514';
  end if;

  insert into public.profiles (id, email, full_name, phone_number)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), ''),
    phone_number
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- 2. BOOKS
create table books (
  id         uuid primary key default gen_random_uuid(),
  title      text not null,
  isbn       text not null unique,
  copies     int not null default 1 check (copies >= 0),
  created_at timestamptz not null default now()
);

-- 3. LOANS
create table loans (
  id          uuid primary key default gen_random_uuid(),
  book_id     uuid not null references books(id) on delete restrict,
  member_id   uuid not null references profiles(id) on delete restrict,
  borrowed_at timestamptz not null default now(),
  due_date    date not null,
  returned    boolean not null default false,
  returned_at timestamptz
);

-- 4. Block the browser from reading these tables directly.
-- No policies = the public "anon" key sees nothing. Django connects as the
-- database owner, so it can still read and write. (Browser -> Django -> Supabase)
alter table profiles enable row level security;
alter table books    enable row level security;
alter table loans    enable row level security;

-- 5. SAMPLE DATA (10 books)
insert into books (title, isbn, copies) values
  ('Things Fall Apart',          '9780385474542', 3),
  ('Long Walk to Freedom',       '9780316548182', 2),
  ('Cry, the Beloved Country',   '9780743262170', 2),
  ('Half of a Yellow Sun',       '9781400095209', 1),
  ('Disgrace',                   '9780140296402', 2),
  ('Born a Crime',               '9780399588174', 4),
  ('The Hobbit',                 '9780547928227', 3),
  ('1984',                       '9780451524935', 2),
  ('To Kill a Mockingbird',      '9780061120084', 1),
  ('Python Crash Course',        '9781593279288', 5);

-- Sample loans need a real user, so add them AFTER you sign up (Step 4).
-- Copy your user id from Authentication -> Users, then run e.g.:
-- insert into loans (book_id, member_id, due_date) values
--   ((select id from books where isbn = '9780385474542'), 'YOUR-USER-ID', current_date + 14),
--   ((select id from books where isbn = '9780316548182'), 'YOUR-USER-ID', current_date - 3); -- overdue

-- 6. VIEW: loans that are not returned and past their due date
create view overdue_loans as
select
  l.id as loan_id,
  b.title,
  l.member_id,
  l.due_date,
  current_date - l.due_date as days_late
from loans l
join books b on b.id = l.book_id
where l.returned = false
  and l.due_date < current_date;
