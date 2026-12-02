-- Run once in Supabase SQL Editor for projects that already ran schema.sql.
alter table public.profiles
  add column if not exists email text not null default '',
  add column if not exists full_name text not null default '',
  add column if not exists phone_number text not null default '',
  add column if not exists is_active boolean not null default true,
  add column if not exists created_at timestamptz not null default now();

update public.profiles as profile
set
  email = coalesce(auth_user.email, profile.email),
  full_name = coalesce(nullif(trim(auth_user.raw_user_meta_data ->> 'full_name'), ''), profile.full_name),
  phone_number = coalesce(nullif(trim(auth_user.raw_user_meta_data ->> 'phone_number'), ''), profile.phone_number)
from auth.users as auth_user
where auth_user.id = profile.id;

create or replace function public.handle_new_user() returns trigger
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
