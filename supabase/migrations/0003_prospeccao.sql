-- Sem Planilhas: prospecção (cliente ideal, fila e conversas). Idempotente.
alter table settings add column if not exists prospeccao jsonb;

create table if not exists prospects (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  empresa text not null,
  contato text,
  cargo text,
  fato text not null,
  fato_em timestamptz,
  fonte text not null default '',
  fonte_url text,
  combina text not null default '',
  nota integer not null default 0 check (nota between 0 and 100),
  status text not null default 'fila' check (status in ('fila','abordada','respondeu','lead','encerrada')),
  qualificada boolean not null default false,
  adiada_ate timestamptz,
  ultimo_toque timestamptz,
  retomadas integer not null default 0,
  motivo text,
  lead_id uuid references leads(id) on delete set null,
  anterior jsonb
);
create index if not exists prospects_status_idx on prospects (status, created_at desc);
alter table prospects enable row level security;

insert into schema_migrations (version) values ('0003_prospeccao') on conflict do nothing;
