-- Folders get an optional description, like data models.
alter table public.folders
	add column description text not null default '' check (length(description) <= 2000);
