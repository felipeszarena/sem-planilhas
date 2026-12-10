-- Sem Planilhas: conversa pronta por empresa (dez/2026). Idempotente.
-- pergunta: a pergunta da primeira mensagem, escrita para aquela pessoa.
-- segunda_pergunta: para usar se ela responder. resumo: o que a fonte diz, sem dedução.
alter table prospects add column if not exists pergunta text;
alter table prospects add column if not exists segunda_pergunta text;
alter table prospects add column if not exists resumo text;

insert into schema_migrations (version) values ('0006_conversa') on conflict do nothing;
