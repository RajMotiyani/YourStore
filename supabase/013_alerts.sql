-- 013: problems the bot ran into (shown on /admin), and trial reminder tracking.
create table if not exists app_errors (
  id bigint generated always as identity primary key,
  shop_id uuid references shops(id) on delete cascade,
  kind text not null,
  message text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists app_errors_created on app_errors (created_at desc);
alter table app_errors enable row level security;
-- Only the server reads and writes it (no policy for owners).
grant select, insert, delete on app_errors to service_role;

alter table shop_billing add column if not exists reminded_at timestamptz;
