/**
 * Verifica uma instalação real (spike da fase 0): envs, Supabase REST,
 * migrations, RLS, login e Resend — sem criar nada na conta do usuário.
 *
 *   npm run check:prod                       envs do .env.local
 *   npm run check:prod -- --url https://...  também checa o deploy
 *   npm run check:prod -- --enviar           manda um e-mail de teste ao 1º OWNER_EMAILS
 *
 * Sai com código 1 se algo obrigatório falhar.
 */
import fs from "node:fs";
import path from "node:path";

type Estado = "ok" | "falha" | "aviso" | "pulado";
const linhas: { estado: Estado; item: string; detalhe: string }[] = [];
const marca: Record<Estado, string> = { ok: "✓", falha: "✗", aviso: "!", pulado: "–" };
const registrar = (estado: Estado, item: string, detalhe = "") => linhas.push({ estado, item, detalhe });

const args = process.argv.slice(2);
const opt = (nome: string) => {
  const i = args.indexOf(`--${nome}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const ENVIAR = args.includes("--enviar");
const DEPLOY = opt("url")?.replace(/\/$/, "");

const env = (k: string) => process.env[k]?.trim() || "";
const URL_SB = env("NEXT_PUBLIC_SUPABASE_URL").replace(/\/$/, "");
const ANON = env("NEXT_PUBLIC_SUPABASE_ANON_KEY");
const SERVICE = env("SUPABASE_SERVICE_ROLE_KEY");
const OWNERS = env("OWNER_EMAILS").split(",").map((e) => e.trim()).filter(Boolean);
const PG = env("POSTGRES_URL_NON_POOLING") || env("POSTGRES_URL") || env("DATABASE_URL");
const RESEND = env("RESEND_API_KEY");
const FROM = env("EMAIL_FROM");
/** Só para teste: aponta o Resend para um servidor falso. */
const RESEND_API = (env("RESEND_API_URL") || "https://api.resend.com").replace(/\/$/, "");

async function http(url: string, init?: RequestInit): Promise<{ status: number; body: unknown; headers: Headers }> {
  const res = await fetch(url, { ...init, redirect: "manual" });
  const text = await res.text();
  let body: unknown = text;
  try {
    body = JSON.parse(text);
  } catch {
    // corpo não é JSON
  }
  return { status: res.status, body, headers: res.headers };
}

/** Versões esperadas: os .sql do núcleo e das pastas de módulos, na ordem do /setup. */
function versoesEsperadas(): string[] {
  const raiz = path.join(process.cwd(), "supabase", "migrations");
  const versoes: string[] = [];
  const ler = (dir: string) => {
    for (const nome of fs.readdirSync(dir).sort()) {
      const p = path.join(dir, nome);
      if (fs.statSync(p).isDirectory()) ler(p);
      else if (nome.endsWith(".sql")) versoes.push(nome.replace(/\.sql$/, ""));
    }
  };
  ler(raiz);
  return versoes;
}

// 1 · envs
for (const k of ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "OWNER_EMAILS"]) {
  registrar(env(k) ? "ok" : "falha", `env ${k}`, env(k) ? "" : "obrigatória em produção");
}
for (const k of ["POSTGRES_URL_NON_POOLING", "RESEND_API_KEY", "EMAIL_FROM", "NEXT_PUBLIC_SITE_URL", "CRON_SECRET"]) {
  registrar(env(k) || (k === "POSTGRES_URL_NON_POOLING" && PG) ? "ok" : "aviso", `env ${k}`, env(k) ? "" : "opcional");
}

if (URL_SB && SERVICE) {
  const sh = { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` };

  // 2 · banco e migrations
  const mig = await http(`${URL_SB}/rest/v1/schema_migrations?select=version`, { headers: sh });
  if (mig.status === 200 && Array.isArray(mig.body)) {
    const aplicadas = (mig.body as { version: string }[]).map((r) => r.version);
    const faltam = versoesEsperadas().filter((v) => !aplicadas.includes(v));
    registrar(faltam.length ? "falha" : "ok", "migrations aplicadas", faltam.length ? `faltam: ${faltam.join(", ")} — rode o /setup ou npm run db:migrate` : aplicadas.join(", "));
  } else if (mig.status === 401 || mig.status === 403) {
    registrar("falha", "Supabase REST com a service key", `HTTP ${mig.status}: confira SUPABASE_SERVICE_ROLE_KEY`);
  } else {
    registrar("falha", "migrations aplicadas", `tabela schema_migrations não encontrada (HTTP ${mig.status}) — rode o /setup`);
  }

  const st = await http(`${URL_SB}/rest/v1/settings?select=id,studio_name`, { headers: sh });
  const linha = Array.isArray(st.body) ? (st.body as { studio_name: string }[])[0] : undefined;
  registrar(linha ? "ok" : "aviso", "dados do estúdio", linha ? linha.studio_name : "linha de settings vazia — preencha no /setup");

  // 3 · RLS: a chave pública não pode ler dados
  if (ANON) {
    const vaz = await http(`${URL_SB}/rest/v1/leads?select=id&limit=1`, { headers: { apikey: ANON, Authorization: `Bearer ${ANON}` } });
    const leu = vaz.status === 200 && Array.isArray(vaz.body) && vaz.body.length > 0;
    registrar(leu ? "falha" : "ok", "RLS: chave pública não lê leads", leu ? "a anon key leu dados — ligue o RLS (0001_init.sql)" : `HTTP ${vaz.status}`);
  }

  // 4 · auth (sem criar usuário nem mandar e-mail)
  const users = await http(`${URL_SB}/auth/v1/admin/users?per_page=1`, { headers: sh });
  registrar(users.status === 200 ? "ok" : "falha", "Supabase Auth (admin)", users.status === 200 ? "" : `HTTP ${users.status}`);
  if (ANON) {
    const cfg = await http(`${URL_SB}/auth/v1/settings`, { headers: { apikey: ANON } });
    const email = (cfg.body as { external?: { email?: boolean } })?.external?.email;
    registrar(email ? "ok" : "falha", "login por e-mail habilitado", email ? "" : `provider de e-mail desligado (HTTP ${cfg.status})`);
  }
} else {
  registrar("pulado", "Supabase", "sem URL ou service key: o app roda em modo demo");
}

// 5 · Postgres direto (migrations pelo /setup)
if (PG) {
  try {
    const { default: postgres } = await import("postgres");
    const local = /(@|\/\/)(localhost|127\.0\.0\.1)[:/]/.test(PG);
    const sql = postgres(PG, { ssl: local ? false : "require", max: 1, prepare: false, connect_timeout: 10 });
    await sql`select 1`;
    await sql.end({ timeout: 5 });
    registrar("ok", "conexão direta ao Postgres");
  } catch (error) {
    registrar("falha", "conexão direta ao Postgres", (error as Error).message);
  }
} else {
  registrar("aviso", "conexão direta ao Postgres", "sem POSTGRES_URL: o /setup mostra o SQL para colar");
}

// 6 · Resend
if (RESEND) {
  const rh = { Authorization: `Bearer ${RESEND}`, "Content-Type": "application/json" };
  const dominio = /@([^>\s]+)>?\s*$/.exec(FROM)?.[1]?.toLowerCase();
  const doms = await http(`${RESEND_API}/domains`, { headers: rh });
  if (doms.status === 200) {
    const lista = ((doms.body as { data?: { name: string; status: string }[] }).data ?? []);
    const d = lista.find((x) => x.name.toLowerCase() === dominio);
    registrar(d?.status === "verified" ? "ok" : "falha", "Resend: domínio do EMAIL_FROM", d ? `${d.name}: ${d.status}` : `${dominio ?? "EMAIL_FROM sem domínio"} não está na conta`);
  } else {
    registrar("aviso", "Resend: domínio do EMAIL_FROM", `não deu para listar domínios (HTTP ${doms.status}; chave só de envio?) — use --enviar`);
  }
  if (ENVIAR && OWNERS[0]) {
    const envio = await http(`${RESEND_API}/emails`, {
      method: "POST",
      headers: rh,
      body: JSON.stringify({ from: FROM || "Sem Planilhas <onboarding@resend.dev>", to: [OWNERS[0]], subject: "Sem Planilhas · teste de envio", text: "Se este e-mail chegou, o Resend está pronto." }),
    });
    registrar(envio.status === 200 ? "ok" : "falha", `Resend: envio de teste para ${OWNERS[0]}`, envio.status === 200 ? "confira a caixa de entrada" : JSON.stringify(envio.body));
  }
} else {
  registrar("aviso", "Resend", "sem RESEND_API_KEY: o app oferece copiar link");
}

// 7 · deploy
if (DEPLOY) {
  const login = await http(`${DEPLOY}/login`);
  registrar(login.status === 200 || login.status === 307 ? "ok" : "falha", "deploy responde", `GET /login → HTTP ${login.status}`);
  const painel = await http(`${DEPLOY}/dashboard`);
  const csp = painel.headers.get("content-security-policy") ?? "";
  registrar(/frame-ancestors 'none'/.test(csp) ? "ok" : "falha", "painel não abre em iframe", csp || "sem Content-Security-Policy");
  const form = await http(`${DEPLOY}/f`);
  const cspF = form.headers.get("content-security-policy") ?? "";
  registrar(/frame-ancestors \*/.test(cspF) ? "ok" : "falha", "formulário /f embutível", cspF || "sem Content-Security-Policy");
  const token = await http(`${DEPLOY}/p/zzz`);
  registrar(token.status === 404 ? "ok" : "aviso", "token malformado dá 404", `GET /p/zzz → HTTP ${token.status}`);
}

const largura = Math.max(...linhas.map((l) => l.item.length));
for (const l of linhas) console.log(`${marca[l.estado]} ${l.item.padEnd(largura)}  ${l.detalhe}`);
const falhas = linhas.filter((l) => l.estado === "falha").length;
console.log(falhas ? `\n${falhas} item(ns) obrigatório(s) falharam.` : "\nTudo certo para produção.");
process.exit(falhas ? 1 : 0);
