import "server-only";
import { authConfigured, ownerEmails } from "@/lib/auth";
import { dbConfigured } from "@/lib/db";
import { mailConfigured } from "@/lib/mailer";
import { databaseUrl } from "@/lib/migrate";

/** Checklist das envs — usado no /setup e em Configurações. */
export function integrationStatus() {
  return [
    {
      key: "db",
      label: "Supabase — banco de dados",
      ok: dbConfigured(),
      detail: "NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY",
    },
    {
      key: "auth",
      label: "Supabase — login por magic link",
      ok: authConfigured(),
      detail: "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    },
    {
      key: "owners",
      label: "Quem pode entrar",
      ok: ownerEmails().length > 0,
      detail: ownerEmails().length ? ownerEmails().join(", ") : "OWNER_EMAILS (e-mails separados por vírgula)",
    },
    {
      key: "postgres",
      label: "Conexão direta ao Postgres (migrations automáticas)",
      ok: Boolean(databaseUrl()),
      detail: "POSTGRES_URL_NON_POOLING / POSTGRES_URL — opcional: sem ela, cole o SQL no editor",
    },
    {
      key: "mail",
      label: "Resend — e-mails",
      ok: mailConfigured(),
      detail: process.env.EMAIL_FROM
        ? `Envia como ${process.env.EMAIL_FROM}`
        : "RESEND_API_KEY + EMAIL_FROM — opcional: sem ela, você copia os links",
    },
    {
      key: "cron",
      label: "Lembretes de vencimento (cron diário)",
      ok: Boolean(process.env.CRON_SECRET),
      detail: "CRON_SECRET — opcional: sem ela, o cliente não recebe lembrete das parcelas",
    },
  ];
}
