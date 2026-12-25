-- Formulir pendaftaran mentor lengkap A-J (25 Des 2026)
alter table public.mentor_applications
  add column if not exists detail jsonb not null default '{}'::jsonb;
