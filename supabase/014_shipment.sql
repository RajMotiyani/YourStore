-- 014: courier details for shipped orders (courier name, AWB / tracking number, tracking link, receipt photo).
alter table orders add column if not exists shipment jsonb;
