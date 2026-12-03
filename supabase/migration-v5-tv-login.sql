-- CineHub: "Sign in on TV with your phone" (QR login)
-- Run once: Supabase -> SQL Editor -> paste -> Run.
--
-- Flow:  TV shows QR (code) -> phone scans -> `tv-approve` edge function marks the code
--        approved and stores a one-time token -> TV polls `tv_login_poll`, gets the token
--        once and turns it into a normal session.

create table if not exists public.tv_login_codes (
  code        text primary key,
  secret_hash text not null,            -- sha256 of the secret only the TV knows
  token_hash  text,                     -- one-time login token, filled when the phone approves
  status      text not null default 'pending' check (status in ('pending','approved','used')),
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '10 minutes'
);

-- Nobody can read or write this table directly; only the functions below (and the edge function).
alter table public.tv_login_codes enable row level security;
revoke all on public.tv_login_codes from anon, authenticated;

-- TV: ask for a fresh code. The TV keeps `p_secret`, the database keeps only its hash.
create or replace function public.tv_login_create(p_secret text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
begin
  if p_secret is null or length(p_secret) < 16 then
    raise exception 'secret too short';
  end if;
  delete from public.tv_login_codes where expires_at < now() - interval '1 hour';
  loop
    v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    begin
      insert into public.tv_login_codes (code, secret_hash)
      values (v_code, encode(sha256(convert_to(p_secret, 'utf8')), 'hex'));
      return v_code;
    exception when unique_violation then
      null; -- extremely unlikely: pick another code
    end;
  end loop;
end;
$$;

-- TV: check whether the phone approved. The token is handed out exactly once.
create or replace function public.tv_login_poll(p_code text, p_secret text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.tv_login_codes%rowtype;
begin
  select * into r from public.tv_login_codes where code = upper(p_code) for update;
  if not found or r.secret_hash <> encode(sha256(convert_to(coalesce(p_secret, ''), 'utf8')), 'hex') then
    return json_build_object('status', 'invalid');
  end if;
  if r.expires_at < now() or r.status = 'used' then
    return json_build_object('status', 'expired');
  end if;
  if r.status = 'approved' then
    update public.tv_login_codes set status = 'used', token_hash = null where code = r.code;
    return json_build_object('status', 'approved', 'token_hash', r.token_hash);
  end if;
  return json_build_object('status', 'pending');
end;
$$;

revoke all on function public.tv_login_create(text) from public;
revoke all on function public.tv_login_poll(text, text) from public;
grant execute on function public.tv_login_create(text) to anon, authenticated;
grant execute on function public.tv_login_poll(text, text) to anon, authenticated;
