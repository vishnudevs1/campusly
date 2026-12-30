create table if not exists pilot_invites (
  email text primary key,
  invited_by text,
  created_at timestamptz not null default now()
);

create table if not exists pilot_invite_links (
  token text primary key,
  email text,
  created_by text not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  used_by text,
  created_at timestamptz not null default now()
);

create table if not exists pilot_waitlist (
  email text primary key,
  created_at timestamptz not null default now()
);

insert into pilot_invites (email, invited_by)
select email, 'seed' from users
on conflict (email) do nothing;

alter table pilot_invites enable row level security;
alter table pilot_invites force row level security;
alter table pilot_invite_links enable row level security;
alter table pilot_invite_links force row level security;
alter table pilot_waitlist enable row level security;
alter table pilot_waitlist force row level security;

drop policy if exists pilot_invites_all on pilot_invites;
create policy pilot_invites_all on pilot_invites for all using (
  app_is_admin() or app_uid() is null
) with check (
  app_is_admin() or app_uid() is null
);

drop policy if exists pilot_invite_links_all on pilot_invite_links;
create policy pilot_invite_links_all on pilot_invite_links for all using (
  app_is_admin() or app_uid() is null
) with check (
  app_is_admin() or app_uid() is null
);

drop policy if exists pilot_waitlist_all on pilot_waitlist;
create policy pilot_waitlist_all on pilot_waitlist for all using (
  app_is_admin() or app_uid() is null
) with check (
  app_is_admin() or app_uid() is null
);
