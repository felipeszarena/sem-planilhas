import http from "node:http";
import { spawn } from "node:child_process";
import type { AddressInfo } from "node:net";

export type Resposta = { status?: number; body?: unknown; headers?: Record<string, string | undefined> };
export type Rota = (req: http.IncomingMessage) => Resposta | undefined;

/** Servidor HTTP falso; `rota` devolve a resposta ou undefined (→ 404). */
export async function servidor(rota: Rota) {
  const srv = http.createServer((req, res) => {
    const r = rota(req) ?? { status: 404, body: { message: "not found" } };
    const corpo = typeof r.body === "string" ? r.body : JSON.stringify(r.body ?? {});
    res.writeHead(r.status ?? 200, { "content-type": "application/json", ...(r.headers as Record<string, string>) });
    res.end(corpo);
  });
  await new Promise<void>((ok) => srv.listen(0, "127.0.0.1", ok));
  const url = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
  return { url, close: () => new Promise<void>((ok) => { srv.close(() => ok()); srv.closeAllConnections(); }) };
}

/** Roda um comando com ambiente limpo (sem as envs reais do usuário). */
export function rodar(cmd: string, args: string[], env: Record<string, string>, cwd = process.cwd()) {
  return new Promise<{ code: number | null; out: string }>((ok) => {
    const p = spawn(cmd, args, { cwd, env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "", ...env } as unknown as NodeJS.ProcessEnv });
    let out = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (out += d));
    p.on("close", (code) => ok({ code, out }));
  });
}

export const verificar = (env: Record<string, string>, extra: string[] = []) =>
  rodar("node", ["scripts/verificar-producao.mts", ...extra], env);
