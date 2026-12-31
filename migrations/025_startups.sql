create table if not exists startups (
  id text primary key,
  college_id text not null default 'col-vgu',
  submitter_id text not null references users(id),
  name text not null,
  one_liner text not null,
  description text not null default '',
  stage text not null,
  category text not null,
  website text,
  socials jsonb not null default '{}'::jsonb,
  founders jsonb not null default '[]'::jsonb,
  hiring boolean not null default false,
  careers_url text,
  contact text not null,
  open_roles jsonb not null default '[]'::jsonb,
  logo_upload_id text,
  featured boolean not null default false,
  approval_status text not null default 'pending',
  hidden boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists startups_public_list
  on startups (college_id, approval_status, featured desc, created_at desc)
  where deleted_at is null and hidden = false;

create unique index if not exists startups_one_featured
  on startups (college_id)
  where featured = true and deleted_at is null;

alter table startups enable row level security;
alter table startups force row level security;

drop policy if exists startups_select on startups;
create policy startups_select on startups for select using (
  app_is_admin()
  or submitter_id = app_uid()
  or (approval_status = 'approved' and deleted_at is null and hidden = false)
  or app_uid() is null
);

drop policy if exists startups_write on startups;
create policy startups_write on startups for all using (
  app_is_admin() or submitter_id = app_uid() or app_uid() is null
) with check (
  app_is_admin() or submitter_id = app_uid() or app_uid() is null
);

-- Sample listings are demo data. Skip them when the referenced users are absent
-- (for example after reset:demo, which truncates users and keeps schema_migrations).
insert into startups (
  id, college_id, submitter_id, name, one_liner, description, stage, category,
  website, socials, founders, hiring, careers_url, contact, open_roles, featured, approval_status
)
select
  sample.id, sample.college_id, sample.submitter_id, sample.name, sample.one_liner, sample.description,
  sample.stage, sample.category, sample.website, sample.socials, sample.founders, sample.hiring,
  sample.careers_url, sample.contact, sample.open_roles, sample.featured, sample.approval_status
from (
  values
    (
      'startup-campuskart',
      'col-vgu',
      'u-riya',
      'CampusKart',
      'Same-day campus deliveries from the VGU tuck shop to your hostel.',
      'CampusKart lets VGU students order snacks, stationery, and printouts from campus stores and get them dropped at the hostel gate. Built by a CS Sem 4 team after too many missed mess hours.',
      'MVP',
      'Consumer',
      'https://campuskart.example',
      '{"instagram":"https://instagram.com/campuskart.vgu"}'::jsonb,
      '[{"name":"Riya Sharma","userId":"u-riya"},{"name":"Vishnu Kumar","userId":"u-vishnu"}]'::jsonb,
      true,
      'https://campuskart.example/careers',
      'hello@campuskart.example',
      '[{"title":"Campus rider","link":"https://campuskart.example/careers/rider"},{"title":"Hostel ops intern","link":"https://campuskart.example/careers/ops"}]'::jsonb,
      true,
      'approved'
    ),
    (
      'startup-agrosense',
      'col-vgu',
      'u-karan',
      'AgroSense',
      'Soil and weather alerts for Jaipur farms, prototyped in the VGU IoT lab.',
      'AgroSense pairs cheap field sensors with a phone dashboard so nearby farms can water only when the soil actually needs it. Currently piloting with two plots outside Jagatpura.',
      'Prototype',
      'Climate',
      'https://agrosense.example',
      '{"linkedin":"https://linkedin.com/company/agrosense-vgu"}'::jsonb,
      '[{"name":"Karan Jain","userId":"u-karan"}]'::jsonb,
      false,
      null,
      'https://agrosense.example/contact',
      '[]'::jsonb,
      false,
      'approved'
    ),
    (
      'startup-notesai',
      'col-vgu',
      'u-ananya',
      'Notesmith',
      'Turns handwritten VGU lecture notes into unit-wise revision cards.',
      'Notesmith is an alumni-and-student project that photographs notebook pages, splits them by unit, and builds flashcards before internals. Looking for student testers from CS and IT.',
      'Idea',
      'EdTech',
      null,
      '{}'::jsonb,
      '[{"name":"Ananya Verma","userId":"u-ananya"},{"name":"Priya Saini","userId":"u-priya"}]'::jsonb,
      true,
      'https://notesmith.example/join',
      'ananya.verma@vgu.ac.in',
      '[{"title":"Student tester","link":"https://notesmith.example/join"}]'::jsonb,
      false,
      'approved'
    )
) as sample (
  id, college_id, submitter_id, name, one_liner, description, stage, category,
  website, socials, founders, hiring, careers_url, contact, open_roles, featured, approval_status
)
where exists (select 1 from users where users.id = sample.submitter_id)
on conflict (id) do nothing;
