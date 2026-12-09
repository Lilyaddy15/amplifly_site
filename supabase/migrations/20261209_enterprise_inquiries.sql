-- Applied to amplifly-prod (subymyoazfdkroxoaahs) on 2026-12-09 as migration "enterprise_inquiries".
-- Employer / workplace pilot inquiries from amplifly.me/enterprise/. Not a mailing list: one row per
-- submission, forwarded to hello@amplifly.me by the enterprise-inquiry Netlify function.
create table if not exists public.enterprise_inquiries (
  id            uuid primary key default gen_random_uuid(),
  name          text check (char_length(name) <= 200),
  email         text not null check (char_length(email) between 3 and 320),
  organization  text not null check (char_length(organization) <= 200),
  role          text check (char_length(role) <= 200),
  cohort_size   text check (char_length(cohort_size) <= 50),
  interest      text check (char_length(interest) <= 50),   -- app alone / app plus wearable / not sure
  message       text check (char_length(message) <= 4000),
  ip            text,
  user_agent    text,
  referrer      text,
  created_at    timestamptz not null default now()
);

comment on table public.enterprise_inquiries is 'Workplace pilot inquiries from the employer page. Filled by the enterprise-inquiry Netlify function and forwarded to hello@amplifly.me.';

-- Same access as the lists: the public can submit, nobody can read inquiries through the API.
alter table public.enterprise_inquiries enable row level security;
drop policy if exists allow_public_insert on public.enterprise_inquiries;
create policy allow_public_insert on public.enterprise_inquiries for insert to anon, authenticated with check (true);

-- The column was first created as "organisation" and renamed to US spelling the same day
-- (applied to amplifly-prod as migration "enterprise_inquiries_us_spelling").
-- alter table public.enterprise_inquiries rename column organisation to organization;

-- "interest" (app alone vs app plus wearable) was added later the same day
-- (applied to amplifly-prod as migration "enterprise_inquiries_interest").
-- alter table public.enterprise_inquiries add column interest text check (char_length(interest) <= 50);
