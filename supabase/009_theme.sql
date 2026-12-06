-- Shop look: brand colour (dashboard, shop page, tracking page) and dashboard light/dark mode.
alter table shops add column if not exists theme_color text not null default '#128c7e';
alter table shops add column if not exists theme_mode text not null default 'light';
