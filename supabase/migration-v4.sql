-- ───────────── CineHub migration v4 (run ONCE in Supabase → SQL editor) ─────────────
-- Profile upgrades + social login support (Google / Discord / Facebook / Telegram).
-- User photos are stored locally on the device, so no Storage bucket is needed.
-- avatar_url only holds the picture that Google/Discord/Facebook hand us at sign-in.

alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists auth_provider text not null default 'email';
alter table public.profiles add column if not exists bio text;

-- Fill the profile from social-login metadata on first sign-in
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  prov text := coalesce(new.raw_app_meta_data->>'provider', 'email');
begin
  insert into public.profiles (id, email, display_name, avatar_url, auth_provider)
  values (
    new.id,
    new.email,
    coalesce(
      nullif(meta->>'display_name', ''),
      nullif(meta->>'full_name', ''),
      nullif(meta->>'name', ''),
      nullif(meta->>'user_name', ''),
      split_part(coalesce(new.email, 'user'), '@', 1)
    ),
    coalesce(nullif(meta->>'avatar_url', ''), nullif(meta->>'picture', '')),
    prov
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Users may edit their own name, colour and bio (role stays locked)
revoke update on public.profiles from anon, authenticated;
grant update (display_name, avatar_color, bio) on public.profiles to authenticated;
