-- Sem Planilhas: ICPs para pesquisa. Idempotente.
-- Os ICPs ficam em settings.prospeccao.icps (jsonb); a empresa guarda de qual ICP veio.
alter table prospects add column if not exists icp text;
create index if not exists prospects_icp on prospects (icp) where icp is not null;

insert into schema_migrations (version) values ('0005_icps') on conflict do nothing;
