-- The shop's own welcome message, sent when a customer says hi.
alter table shops add column if not exists welcome_message text not null default '';
