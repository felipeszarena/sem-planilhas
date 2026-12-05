import { test } from "node:test";
import assert from "node:assert/strict";
import {
  filaDoDia, paraRetomar, aguardando, aplicarAcao, mensagem, lerPerfil, faltaNoPerfil, exemplos,
  ABERTURA_PADRAO, lerEdicao, mudarStatus, type Prospect, type Acao, type StatusProspect,
} from "../lib/prospeccao.ts";

const DIA = 864e5;
const now = Date.parse("2026-06-10T12:00:00Z");
const iso = (diasAtras: number) => new Date(now - diasAtras * DIA).toISOString();
let seq = 0;
const p = (o: Partial<Prospect> = {}): Prospect => ({
  id: `p${++seq}`, created_at: iso(10), empresa: "Acme", contato: "Ana Souza", cargo: null, fato: "abriu filial",
  fato_em: null, fonte: "", fonte_url: null, combina: "", nota: 50, status: "fila", qualificada: false,
  adiada_ate: null, ultimo_toque: null, retomadas: 0, motivo: null, lead_id: null, anterior: null, email: null, linkedin: null, site: null, notas: [], icp: null, ...o,
});

test("filaDoDia: qualificada, nota, mais antiga; esconde adiada até a data e outros status", () => {
  const a = p({ id: "a", nota: 90 });
  const b = p({ id: "b", nota: 10, qualificada: true });
  const c = p({ id: "c", nota: 90, created_at: iso(20) });
  const adiada = p({ id: "adiada", nota: 99, adiada_ate: new Date(now + 1000).toISOString() });
  const venceu = p({ id: "venceu", nota: 1, adiada_ate: iso(0) });
  const fora = p({ id: "fora", status: "abordada" });
  assert.deepEqual(filaDoDia([a, b, c, adiada, venceu, fora], now).map((x) => x.id), ["b", "c", "a", "venceu"]);
});

test("paraRetomar: 3 dias, uma vez só; aguardando é o resto das abordadas", () => {
  const velha = p({ id: "velha", status: "abordada", ultimo_toque: iso(3) });
  const nova = p({ id: "nova", status: "abordada", ultimo_toque: iso(2.9) });
  const jaRetomada = p({ id: "ja", status: "abordada", ultimo_toque: iso(10), retomadas: 1 });
  const fila = p({ id: "fila", ultimo_toque: iso(10) });
  const ps = [velha, nova, jaRetomada, fila];
  assert.deepEqual(paraRetomar(ps, now).map((x) => x.id), ["velha"]);
  assert.deepEqual(aguardando(ps, now).map((x) => x.id), ["nova", "ja"]);
});

test("aplicarAcao: permitidas por estado; resto devolve null", () => {
  const todas: Acao[] = ["abordei", "qualificar", "adiar", "descartar", "respondeu", "reenviei", "encerrar"];
  const ok: Record<StatusProspect, Acao[]> = {
    fila: ["abordei", "qualificar", "adiar", "descartar"], abordada: ["respondeu", "reenviei", "encerrar"],
    respondeu: ["encerrar"], lead: [], encerrada: [],
  };
  for (const [st, perm] of Object.entries(ok) as [StatusProspect, Acao[]][])
    for (const a of todas) assert.equal(aplicarAcao(p({ status: st }), a, now) === null, !perm.includes(a), `${st}/${a}`);
});

test("aplicarAcao: efeitos de cada ação", () => {
  const agora = new Date(now).toISOString();
  const f = p();
  assert.deepEqual({ s: aplicarAcao(f, "abordei", now)!.status, t: aplicarAcao(f, "abordei", now)!.ultimo_toque }, { s: "abordada", t: agora });
  assert.equal(aplicarAcao(f, "qualificar", now)!.qualificada, true);
  assert.equal(aplicarAcao(f, "adiar", now)!.adiada_ate, new Date(now + DIA).toISOString());
  const d = aplicarAcao(f, "descartar", now, "Setor errado")!;
  assert.equal(d.status, "encerrada"); assert.equal(d.motivo, "Setor errado");
  assert.equal(aplicarAcao(f, "descartar", now, "inventado")!.motivo, "Outro");
  assert.equal(aplicarAcao(f, "descartar", now)!.motivo, "Outro");
  const ab = p({ status: "abordada", ultimo_toque: iso(5) });
  assert.equal(aplicarAcao(ab, "respondeu", now)!.status, "respondeu");
  const r = aplicarAcao(ab, "reenviei", now)!;
  assert.equal(r.retomadas, 1); assert.equal(r.ultimo_toque, agora);
  const e = aplicarAcao(ab, "encerrar", now)!;
  assert.equal(e.status, "encerrada"); assert.equal(e.motivo, "Sem continuidade");
});

test("aplicarAcao: anterior restaura o estado", () => {
  const ab = p({ status: "abordada", qualificada: true, ultimo_toque: iso(5), retomadas: 0, adiada_ate: iso(1), motivo: null });
  const mud = aplicarAcao(ab, "reenviei", now)!;
  const depois = { ...ab, ...mud };
  const restaurado = { ...depois, ...depois.anterior! };
  for (const k of ["status", "qualificada", "adiada_ate", "ultimo_toque", "retomadas", "motivo"] as const)
    assert.deepEqual(restaurado[k], ab[k], k);
});

test("mensagem: com e sem contato; variável desconhecida fica", () => {
  assert.equal(mensagem(p(), ""), "Oi, Ana! Vi que a Acme abriu filial. Como vocês estão lidando com isso?");
  assert.equal(mensagem(p({ contato: null }), "  "), "Oi, tudo bem! Vi que a Acme abriu filial. Como vocês estão lidando com isso?");
  assert.equal(mensagem(p(), "{nome} {cargo} {empresa}"), "Ana {cargo} Acme");
});

test("lerPerfil: lixo e limites", () => {
  for (const lixo of [null, undefined, 42, "x", []]) {
    const r = lerPerfil(lixo);
    assert.deepEqual(r, { vende: "", bom: "", ruim: "", sinal: "", onde: "", abertura: ABERTURA_PADRAO });
  }
  const r = lerPerfil({ vende: "  café  ", bom: 7, extra: "x", sinal: "a".repeat(700), abertura: "   " });
  assert.equal(r.vende, "café"); assert.equal(r.bom, ""); assert.equal(r.sinal.length, 600);
  assert.equal(r.abertura, ABERTURA_PADRAO); assert.ok(!("extra" in r));
});

test("faltaNoPerfil: ruim é opcional", () => {
  assert.deepEqual(faltaNoPerfil(lerPerfil({})), ["vende", "bom", "sinal", "onde"]);
  assert.deepEqual(faltaNoPerfil(lerPerfil({ vende: "a", bom: "b", sinal: "c", onde: "d" })), []);
});

test("exemplos: sem nomes repetidos e na fila", () => {
  const ex = exemplos(now);
  assert.equal(new Set(ex.map((e) => e.empresa)).size, ex.length);
  assert.equal(new Set(ex.map((e) => e.contato)).size, ex.length);
  assert.ok(ex.every((e) => e.status === "fila"));
});

test("lerEdicao: ignora campos desconhecidos; vazio vira null (fonte e combina viram \"\")", () => {
  assert.deepEqual(lerEdicao({ empresa: "  Beta ", status: "lead", nota: 99, id: "x" }), { empresa: "Beta" });
  assert.deepEqual(lerEdicao({ contato: " ", fonte: "", combina: 7, email: "" }), { contato: null, fonte: "", combina: "", email: null });
  for (const lixo of [null, undefined, 42, "x"]) assert.deepEqual(lerEdicao(lixo), {});
});

test("lerEdicao: empresa e fato vazios dão erro", () => {
  for (const raw of [{ empresa: "" }, { empresa: "   " }, { empresa: 5 }, { fato: "" }, { fato: null }]) {
    const r = lerEdicao(raw);
    assert.ok("erro" in r && r.erro, JSON.stringify(raw));
  }
});

test("lerEdicao: links ganham https; esquemas que não são http(s) são recusados", () => {
  for (const k of ["fonte_url", "linkedin", "site"] as const) {
    assert.deepEqual(lerEdicao({ [k]: "exemplo.com/a" }), { [k]: "https://exemplo.com/a" });
    assert.deepEqual(lerEdicao({ [k]: "http://exemplo.com" }), { [k]: "http://exemplo.com" });
    for (const ruim of ["javascript:alert(1)", "JavaScript:alert(1)", " javascript:alert(1)", "data:text/html,x", "ftp://x.com"])
      assert.ok("erro" in lerEdicao({ [k]: ruim }), `${k} ${ruim}`);
    assert.deepEqual(lerEdicao({ [k]: "" }), { [k]: null });
  }
});

test("mudarStatus: de/para lead e mesma etapa devolvem null", () => {
  assert.equal(mudarStatus(p({ status: "lead" }), "fila", now), null);
  assert.equal(mudarStatus(p({ status: "respondeu" }), "lead", now), null);
  for (const s of ["fila", "abordada", "respondeu", "encerrada"] as const) assert.equal(mudarStatus(p({ status: s }), s, now), null, s);
});

test("mudarStatus: anterior guarda o estado; abordada grava ultimo_toque", () => {
  const antes = { status: "encerrada" as const, qualificada: true, adiada_ate: iso(1), ultimo_toque: iso(8), retomadas: 1, motivo: "Setor errado" };
  const m = mudarStatus(p(antes), "abordada", now)!;
  assert.deepEqual(m.anterior, antes);
  assert.equal(m.status, "abordada");
  assert.equal(m.ultimo_toque, new Date(now).toISOString());
  assert.equal(m.retomadas, 0);
  assert.equal(m.adiada_ate, null);
  assert.equal(m.motivo, null);
  const e = mudarStatus(p(), "encerrada", now)!;
  assert.equal(e.motivo, "Outro");
  assert.ok(!("ultimo_toque" in e));
});

test("perfilDeArquivo: lê o perfil do app, o config do npx e recusa o resto", async () => {
  const { icpsDeArquivo, jsonDoArquivo, perfilDeArquivo } = await import("../lib/prospeccao.ts");
  const { readFileSync } = await import("node:fs");
  const config = JSON.parse(readFileSync(new URL("./fixtures/sem-planilhas.config.json", import.meta.url), "utf8"));

  const npx = perfilDeArquivo(config)!;
  assert.match(npx.vende, /Identidade visual/);
  assert.match(npx.bom, /^Pequenas empresas .* Foco: Cresceu agora/);
  assert.match(npx.ruim, /Radar \(contato leve\): Já tem marca madura/);
  assert.match(npx.sinal, /unidade nova/);
  assert.equal(npx.onde, "Jornais de negócios da região. LinkedIn das empresas");
  // "Vi {gatilho}" do npx vira "Vi que a {empresa} {fato}" no app; {seu_nome} e {sua_frase} são preenchidos.
  assert.equal(npx.abertura, "Oi, {nome}! Vi que a {empresa} {fato}. Sou Ana, faço marca e site para empresas em crescimento. Vale conectar?");
  assert.ok(Object.values(npx).every((v) => v.length < 600));

  // O formato do app, solto ou dentro de { perfil }.
  const app = { vende: "X", bom: "Y", ruim: "", sinal: "Z", onde: "W", abertura: "Oi, {nome}!" };
  assert.deepEqual(perfilDeArquivo(app), perfilDeArquivo({ perfil: app }));

  const icps = icpsDeArquivo(config);
  assert.deepEqual(icps.map((i) => i.id), ["clinicas", "escolas"]);
  assert.equal(icps[0].abertura, "Oi, {nome}! Vi que a {empresa} {fato}. Faço marca para clínicas em crescimento. Vale conectar?");

  // Doc baixado em .md: o JSON vem num bloco de código, depois de outros blocos.
  const md = "# Doc\n\n```\nnão é json\n```\n\n```\n" + JSON.stringify(config, null, 2) + "\n```\n";
  assert.deepEqual(perfilDeArquivo(jsonDoArquivo(md)), npx);
  assert.equal(jsonDoArquivo("# Só texto"), null);

  assert.equal(perfilDeArquivo({ qualquer: 1 }), null);
  assert.equal(perfilDeArquivo("texto"), null);
});
