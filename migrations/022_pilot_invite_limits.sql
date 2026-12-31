alter table pilot_invite_links add column if not exists max_uses int not null default 1;
alter table pilot_invite_links add column if not exists use_count int not null default 0;

update pilot_invite_links
set use_count = 1
where used_at is not null and use_count = 0;
