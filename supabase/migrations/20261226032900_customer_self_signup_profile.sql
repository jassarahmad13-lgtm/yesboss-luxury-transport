-- Create a Customer-only profile at Auth signup without trusting a requested role.
create schema if not exists private;

create or replace function private.yesboss_create_customer_profile_on_signup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_signup_type text;
  v_full_name text;
  v_mobile text;
begin
  v_signup_type := coalesce(new.raw_user_meta_data ->> 'yesboss_signup_type', '');
  if v_signup_type <> 'customer' then
    return new;
  end if;

  v_full_name := trim(coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  v_mobile := trim(coalesce(new.raw_user_meta_data ->> 'mobile', ''));

  if char_length(v_full_name) < 2 or char_length(v_full_name) > 100 then
    raise exception 'Customer name must contain 2 to 100 characters.';
  end if;

  if v_mobile !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'A valid international mobile number is required for customer registration.';
  end if;

  insert into public.profiles (id, full_name, mobile, role, is_active)
  values (new.id, v_full_name, v_mobile, 'customer', true)
  on conflict (id) do nothing;

  return new;
end;
$$;

revoke all on function private.yesboss_create_customer_profile_on_signup() from public, anon, authenticated;

drop trigger if exists on_auth_user_created_customer_profile on auth.users;
create trigger on_auth_user_created_customer_profile
  after insert on auth.users
  for each row
  execute function private.yesboss_create_customer_profile_on_signup();
