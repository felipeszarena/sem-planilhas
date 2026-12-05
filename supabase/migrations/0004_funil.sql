-- Sem Planilhas: funil configurável e fichas de prospecção. Idempotente.
-- As fases passam a ser da pessoa (settings.funil): a lista fixa deixa de valer.
alter table leads drop constraint if exists leads_stage_check;
alter table leads add column if not exists pos_venda text;
alter table settings add column if not exists funil jsonb;

alter table prospects add column if not exists email text;
alter table prospects add column if not exists linkedin text;
alter table prospects add column if not exists site text;
alter table prospects add column if not exists notas jsonb not null default '[]';

insert into schema_migrations (version) values ('0004_funil') on conflict do nothing;
