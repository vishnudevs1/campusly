alter table events add column if not exists approval_status text not null default 'pending';
alter table news add column if not exists approval_status text not null default 'pending';

update events set approval_status = 'approved' where approval_status = 'pending';
update news set approval_status = 'approved' where approval_status = 'pending';
