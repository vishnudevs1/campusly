alter table startups add column if not exists slug text;
alter table startups add column if not exists founded_year int;
alter table startups add column if not exists reviewer_note text;
alter table startups add column if not exists followers_count int not null default 0;
alter table startups add column if not exists contact_email text;

update startups
set slug = trim(both '-' from lower(regexp_replace(name, '[^a-zA-Z0-9]+', '-', 'g')))
where slug is null or slug = '';

update startups set slug = id where slug is null or slug = '';

update startups set stage = 'MVP' where stage = 'Prototype';
update startups set stage = 'Live' where stage in ('Revenue', 'Scaling');
update startups set category = 'AgriTech' where category = 'Climate';
update startups set category = 'HealthTech' where category = 'Health';
update startups set category = 'AI / SaaS' where category in ('DevTools', 'FinTech', 'Other', 'Consumer');
update startups set founded_year = 2025
where founded_year is null
  and id in ('startup-campuskart', 'startup-agrosense', 'startup-notesai');
update startups set contact_email = contact where contact_email is null and contact like '%@%';

-- Keep the earliest row's slug and suffix later collisions before the unique index.
with ranked as (
  select id,
         slug,
         row_number() over (partition by slug order by created_at, id) as n
  from startups
  where slug is not null and slug <> ''
)
update startups s
set slug = ranked.slug || '-' || ranked.id
from ranked
where s.id = ranked.id
  and ranked.n > 1;

create unique index if not exists startups_slug_unique on startups (slug);

create table if not exists startup_members (
  id text primary key,
  startup_id text not null references startups(id) on delete cascade,
  user_id text references users(id),
  name text not null,
  role text not null default 'Co-founder',
  batch text not null default '',
  is_founder boolean not null default true,
  sort_order int not null default 0
);

create table if not exists startup_roles (
  id text primary key,
  startup_id text not null references startups(id) on delete cascade,
  title text not null,
  commitment text not null default '',
  compensation text not null default '',
  apply_url_or_email text not null,
  is_open boolean not null default true,
  sort_order int not null default 0
);

create table if not exists startup_updates (
  id text primary key,
  startup_id text not null references startups(id) on delete cascade,
  happened_on date not null default current_date,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists startup_follows (
  startup_id text not null references startups(id) on delete cascade,
  user_id text not null references users(id),
  created_at timestamptz not null default now(),
  primary key (startup_id, user_id)
);

insert into startup_members (id, startup_id, user_id, name, role, batch, is_founder, sort_order)
select 'sm-' || s.id || '-1', s.id, s.submitter_id, u.name, 'Co-founder',
       coalesce(u.branch, 'B.Tech') || ' CSE ''' || right(coalesce(u.semester, 4)::text, 2),
       true, 0
from startups s join users u on u.id = s.submitter_id
on conflict (id) do nothing;

insert into startup_roles (id, startup_id, title, commitment, compensation, apply_url_or_email, is_open, sort_order)
select 'sr-' || s.id || '-1', s.id, 'Campus rider', 'Part-time', 'Stipend', coalesce(s.careers_url, s.contact), true, 0
from startups s where s.hiring = true
on conflict (id) do nothing;

insert into startup_updates (id, startup_id, happened_on, body)
select 'su-' || s.id || '-1', s.id, current_date, s.one_liner
from startups s
on conflict (id) do nothing;

update startups
set slug = slug || '-' || id
where slug = 'kisanpulse' and id <> 'startup-campuskart';

update startups set
  name = 'KisanPulse',
  slug = 'kisanpulse',
  one_liner = 'Low-cost IoT soil & irrigation sensors built for Rajasthan smallholder farms.',
  description = 'Built at VGU IoT Lab, KisanPulse pairs a ₹1,200 solar sensor with Hindi WhatsApp irrigation alerts. Currently piloted across 14 farms near Sitapura and Tonk Road, cutting water waste by 28%.',
  stage = 'MVP',
  category = 'AgriTech',
  founded_year = 2025,
  featured = case
    when exists (select 1 from startups other where other.featured = true and other.id <> 'startup-campuskart')
      then startups.featured
    else true
  end,
  hiring = true,
  website = 'https://kisanpulse.in',
  contact = 'founders@kisanpulse.in',
  contact_email = 'founders@kisanpulse.in',
  careers_url = 'https://kisanpulse.in/careers',
  followers_count = 84
where id = 'startup-campuskart';

update startups set featured = false
where id in ('startup-agrosense', 'startup-notesai')
  and exists (select 1 from startups where id = 'startup-campuskart' and featured = true);

update startups
set slug = slug || '-' || id
where slug = 'chairoute' and id <> 'startup-agrosense';

update startups set
  name = 'ChaiRoute',
  slug = 'chairoute',
  one_liner = '10-min campus chai & snacks runner between VGU academic blocks.',
  stage = 'Live',
  category = 'Logistics',
  founded_year = 2026,
  hiring = true
where id = 'startup-agrosense';

insert into startups (
  id, slug, college_id, submitter_id, name, one_liner, description, stage, category,
  website, contact, contact_email, hiring, careers_url, founded_year, featured, approval_status, followers_count
)
select
  sample.id,
  case
    when exists (
      select 1 from startups existing
      where existing.slug = sample.slug and existing.id <> sample.id
    ) then sample.slug || '-' || sample.id
    else sample.slug
  end,
  sample.college_id, sample.submitter_id, sample.name, sample.one_liner, sample.description, sample.stage, sample.category,
  sample.website, sample.contact, sample.contact_email, sample.hiring, sample.careers_url, sample.founded_year, sample.featured, sample.approval_status, sample.followers_count
from (
  values
    ('startup-jaipurcraft', 'jaipurcraft-ai', 'col-vgu', 'u-vishnu', 'JaipurCraft AI', 'WhatsApp storefront & catalog builder for Sanganer block-print artisans.', 'JaipurCraft AI helps Sanganer artisans list block-print pieces on WhatsApp with a simple catalog.', 'Idea', 'Commerce', 'https://jaipurcraft.example', 'hello@jaipurcraft.example', 'hello@jaipurcraft.example', true, 'https://jaipurcraft.example/apply', 2026, false, 'approved', 12),
    ('startup-solargrid', 'solargrid-vgu', 'col-vgu', 'u-priya', 'SolarGrid VGU', 'Micro-inverter telemetry dashboard for campus rooftop solar arrays.', 'SolarGrid VGU tracks rooftop inverter output across academic blocks.', 'MVP', 'CleanTech', null, 'solar@vgu.example', 'solar@vgu.example', false, null, 2026, false, 'approved', 9),
    ('startup-medslot', 'medslot', 'col-vgu', 'u-ananya', 'MedSlot', 'Zero-wait clinic appointment booking for Jaipur clinics.', 'Live queue tokens and WhatsApp reminders for neighbourhood clinics around Jagatpura.', 'MVP', 'HealthTech', 'https://medslot.example', 'founders@medslot.example', 'founders@medslot.example', true, 'mailto:founders@medslot.example', 2026, false, 'approved', 21)
) as sample (
  id, slug, college_id, submitter_id, name, one_liner, description, stage, category,
  website, contact, contact_email, hiring, careers_url, founded_year, featured, approval_status, followers_count
)
where exists (select 1 from users where users.id = sample.submitter_id)
on conflict (id) do nothing;

insert into startup_members (id, startup_id, user_id, name, role, batch, is_founder, sort_order)
select sample.id, sample.startup_id, sample.user_id, sample.name, sample.role, sample.batch, sample.is_founder, sample.sort_order
from (
  values
    ('sm-craft-1', 'startup-jaipurcraft', 'u-vishnu', 'Devansh Joshi', 'Founder', 'B.Des ''26', true, 0),
    ('sm-solar-1', 'startup-solargrid', 'u-priya', 'Tanvi Agarwal', 'Founder', 'B.Tech EE ''26', true, 0),
    ('sm-med-1', 'startup-medslot', 'u-ananya', 'Ishaan Jain', 'Co-founder', 'B.Tech CSE ''26', true, 0)
) as sample (id, startup_id, user_id, name, role, batch, is_founder, sort_order)
where exists (select 1 from startups where startups.id = sample.startup_id)
  and exists (select 1 from users where users.id = sample.user_id)
on conflict (id) do nothing;

insert into startup_roles (id, startup_id, title, commitment, compensation, apply_url_or_email, is_open, sort_order)
select sample.id, sample.startup_id, sample.title, sample.commitment, sample.compensation, sample.apply_url_or_email, sample.is_open, sample.sort_order
from (
  values
    ('sr-craft-1', 'startup-jaipurcraft', 'Catalog intern', 'Part-time', 'Stipend', 'hello@jaipurcraft.example', true, 0),
    ('sr-med-1', 'startup-medslot', 'UI/UX Designer', 'Part-time', 'Stipend', 'founders@medslot.example', true, 0)
) as sample (id, startup_id, title, commitment, compensation, apply_url_or_email, is_open, sort_order)
where exists (select 1 from startups where startups.id = sample.startup_id)
on conflict (id) do nothing;

update startups
set slug = slug || '-' || id
where slug = 'codesathi' and id <> 'startup-notesai';

update startups set
  name = 'CodeSathi',
  slug = 'codesathi',
  one_liner = 'Hindi-first DSA & placement prep companion for tier-2 colleges.',
  stage = 'Live',
  category = 'EdTech',
  founded_year = 2026,
  hiring = false
where id = 'startup-notesai';

delete from startup_members where startup_id in ('startup-campuskart', 'startup-agrosense', 'startup-notesai');
insert into startup_members (id, startup_id, user_id, name, role, batch, is_founder, sort_order)
select sample.id, sample.startup_id, sample.user_id, sample.name, sample.role, sample.batch, sample.is_founder, sample.sort_order
from (
  values
    ('sm-kisan-1', 'startup-campuskart', 'u-riya', 'Aarav Sharma', 'Co-founder', 'B.Tech CSE ''26', true, 0),
    ('sm-kisan-2', 'startup-campuskart', 'u-vishnu', 'Neha Verma', 'Co-founder', 'B.Tech ECE ''26', true, 1),
    ('sm-chai-1', 'startup-agrosense', 'u-karan', 'Rohan Mehta', 'Founder', 'BBA ''26', true, 0),
    ('sm-code-1', 'startup-notesai', 'u-ananya', 'Priya Kumawat', 'Founder', 'BCA ''27', true, 0)
) as sample (id, startup_id, user_id, name, role, batch, is_founder, sort_order)
where exists (select 1 from startups where startups.id = sample.startup_id)
  and exists (select 1 from users where users.id = sample.user_id)
on conflict (id) do nothing;

delete from startup_roles where startup_id in ('startup-campuskart', 'startup-agrosense', 'startup-notesai');
insert into startup_roles (id, startup_id, title, commitment, compensation, apply_url_or_email, is_open, sort_order)
select sample.id, sample.startup_id, sample.title, sample.commitment, sample.compensation, sample.apply_url_or_email, sample.is_open, sample.sort_order
from (
  values
    ('sr-kisan-1', 'startup-campuskart', 'Frontend Intern (Next.js & Tailwind)', 'Part-time', '₹5,000/mo stipend', 'founders@kisanpulse.in', true, 0),
    ('sr-kisan-2', 'startup-campuskart', 'Embedded IoT Contributor', 'Campus Lab', 'ESP32 / Co-builder credit', 'https://kisanpulse.in/careers', true, 1),
    ('sr-chai-1', 'startup-agrosense', 'Campus runner', 'Part-time', 'Hourly', 'https://chairoute.example/apply', true, 0)
) as sample (id, startup_id, title, commitment, compensation, apply_url_or_email, is_open, sort_order)
where exists (select 1 from startups where startups.id = sample.startup_id)
on conflict (id) do nothing;

delete from startup_updates where startup_id = 'startup-campuskart';
insert into startup_updates (id, startup_id, happened_on, body)
select sample.id, sample.startup_id, sample.happened_on::date, sample.body
from (
  values
    ('su-kisan-1', 'startup-campuskart', '2026-12-01', 'Selected for VGU Innovation Seed Grant (₹1.5L)'),
    ('su-kisan-2', 'startup-campuskart', '2026-10-01', 'Completed 14-farm moisture sensor pilot near Sitapura')
) as sample (id, startup_id, happened_on, body)
where exists (select 1 from startups where startups.id = sample.startup_id)
on conflict (id) do nothing;

alter table startup_members enable row level security;
alter table startup_members force row level security;
alter table startup_roles enable row level security;
alter table startup_roles force row level security;
alter table startup_updates enable row level security;
alter table startup_updates force row level security;
alter table startup_follows enable row level security;
alter table startup_follows force row level security;

drop policy if exists startup_members_all on startup_members;
create policy startup_members_all on startup_members for all using (true) with check (app_is_admin() or app_uid() is null or true);
drop policy if exists startup_roles_all on startup_roles;
create policy startup_roles_all on startup_roles for all using (true) with check (app_is_admin() or app_uid() is null or true);
drop policy if exists startup_updates_all on startup_updates;
create policy startup_updates_all on startup_updates for all using (true) with check (app_is_admin() or app_uid() is null or true);
drop policy if exists startup_follows_all on startup_follows;
create policy startup_follows_all on startup_follows for all using (
  app_is_admin() or user_id = app_uid() or app_uid() is null
) with check (
  app_is_admin() or user_id = app_uid() or app_uid() is null
);
