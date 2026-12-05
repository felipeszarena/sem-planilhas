-- Sem Planilhas — schema inicial (idempotente).
-- Rodado automaticamente pelo wizard /setup (ou `npm run db:migrate`);
-- também pode ser colado inteiro no SQL editor do Supabase.
-- RLS ligado sem policies: só a service key (servidor) acessa os dados.

create extension if not exists pgcrypto;

create table if not exists schema_migrations (
  version text primary key,
  applied_at timestamptz not null default now()
);

create table if not exists settings (
  id text primary key default 'studio',
  studio_name text not null default 'Seu Estúdio',
  legal_name text not null default '',
  tax_id text not null default '',
  address text not null default '',
  email text not null default '',
  whatsapp text not null default '',
  signer_name text not null default '',
  signer_role text not null default '',
  logo_url text,
  accent text not null default '#8E90A1',
  stage_labels jsonb not null default '{}',
  services jsonb not null default '[]',
  onboarded boolean not null default false
);

create table if not exists leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  name text not null,
  email text,
  whatsapp text,
  company text,
  service text,
  budget text,
  message text,
  source text not null default 'manual',
  stage text not null default 'novo'
    check (stage in ('novo','contato','proposta','negociacao','ganho','perdido')),
  value numeric(12,2),
  notes text,
  lost_reason text
);
create index if not exists leads_stage_idx on leads (stage);

create table if not exists activities (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  lead_id uuid not null references leads(id) on delete cascade,
  kind text not null,
  text text not null,
  author text
);
create index if not exists activities_lead_idx on activities (lead_id, created_at desc);

create table if not exists proposals (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  token text unique not null default encode(gen_random_bytes(16), 'hex'),
  lead_id uuid references leads(id) on delete set null,
  title text not null,
  status text not null default 'draft'
    check (status in ('draft','sent','accepted','declined')),
  style text not null default 'criativa',
  intro text,
  results jsonb not null default '[]',
  scope jsonb not null default '[]',
  valid_until date,
  notes text,
  removed jsonb not null default '[]',
  sent_at timestamptz,
  accepted_at timestamptz,
  signer_name text,
  signer_email text,
  view_count integer not null default 0,
  viewed_at timestamptz
);

create table if not exists contracts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  token text unique not null default encode(gen_random_bytes(16), 'hex'),
  lead_id uuid references leads(id) on delete set null,
  proposal_id uuid references proposals(id) on delete set null,
  title text not null,
  template text,
  clauses jsonb not null default '[]',
  value numeric(12,2),
  status text not null default 'draft'
    check (status in ('draft','sent','signed','cancelled')),
  sent_at timestamptz,
  signed_at timestamptz,
  signer_name text,
  signer_doc_type text,
  signer_doc text,
  signer_address text,
  view_count integer not null default 0
);

create table if not exists receivables (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  lead_id uuid references leads(id) on delete set null,
  contract_id uuid references contracts(id) on delete cascade,
  description text not null,
  amount numeric(12,2) not null,
  due_date date not null,
  status text not null default 'pendente'
    check (status in ('pendente','pago','cancelado')),
  paid_at timestamptz,
  payment_url text
);
create index if not exists receivables_due_idx on receivables (due_date);

alter table schema_migrations enable row level security;
alter table settings enable row level security;
alter table leads enable row level security;
alter table activities enable row level security;
alter table proposals enable row level security;
alter table contracts enable row level security;
alter table receivables enable row level security;

insert into settings (id) values ('studio') on conflict (id) do nothing;
insert into schema_migrations (version) values ('0001_init') on conflict do nothing;
