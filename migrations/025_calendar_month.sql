create index if not exists events_month_span
  on events (college_id, starts_at, ends_at)
  where approval_status = 'approved' and deleted_at is null and hidden = false;

create index if not exists planner_user_span
  on planner_items (user_id, starts_at, ends_at);

create index if not exists notices_published_dates
  on notices (status, date_start, date_end);

create index if not exists notices_published_deadline
  on notices (status, deadline)
  where deadline is not null;

create index if not exists form_tasks_open_deadline
  on form_tasks (status, deadline);
