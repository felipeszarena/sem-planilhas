-- Sem Planilhas — pipeline, revisão de cláusulas, hash do
-- contrato e lembretes de vencimento (idempotente).

alter table leads add column if not exists probabilidade integer;
alter table leads add column if not exists fechamento_previsto date;
alter table leads add column if not exists proximo_passo text;
alter table leads add column if not exists proximo_passo_em date;
do $$ begin
  alter table leads add constraint leads_probabilidade_check
    check (probabilidade is null or (probabilidade between 0 and 100));
exception when duplicate_object then null;
end $$;

-- Mudança de etapa na timeline: base da taxa de ganho e dos dias para fechar.
alter table activities add column if not exists from_stage text;
alter table activities add column if not exists to_stage text;

alter table contracts add column if not exists content_hash text;

create table if not exists contract_revisions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  contract_id uuid not null references contracts(id) on delete cascade,
  clause_index integer not null,
  clause_title text not null default '',
  request text not null,
  requester text not null,
  status text not null default 'aberta' check (status in ('aberta','resolvida')),
  resolved_at timestamptz
);
create index if not exists contract_revisions_contract_idx on contract_revisions (contract_id, created_at desc);
alter table contract_revisions enable row level security;

alter table receivables add column if not exists reminded_at timestamptz;
alter table settings add column if not exists reminders boolean not null default true;

insert into schema_migrations (version) values ('0002_comercial') on conflict do nothing;
