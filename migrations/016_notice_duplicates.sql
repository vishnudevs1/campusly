alter table notices add column if not exists duplicate_of text;
drop index if exists notices_dedupe;
create index if not exists notices_duplicate_of on notices (duplicate_of);
