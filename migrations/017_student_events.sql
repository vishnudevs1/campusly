alter table events alter column official set default false;

update events
set official = false
where official = true
  and coalesce(source_url, '') = ''
  and id ~ '^evt-[0-9a-f]{8}-';
