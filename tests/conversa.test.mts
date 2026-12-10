import assert from "node:assert/strict";
import { test } from "node:test";
import { ABERTURA_PADRAO, lerEdicao, mensagem } from "../lib/prospeccao.ts";

const p = { contato: "Ana Lima", empresa: "Casa X", fato: "abriu a segunda unidade" };

test("sem pergunta própria, a abertura padrão fica igual", () => {
  assert.equal(mensagem(p, ""), ABERTURA_PADRAO.replace("{nome}", "Ana").replace("{empresa}", "Casa X").replace("{fato}", "abriu a segunda unidade"));
});

test("com pergunta, a padrão troca a pergunta genérica: uma pergunta só", () => {
  const m = mensagem({ ...p, pergunta: "O que mudou na rotina da equipe?" }, ABERTURA_PADRAO);
  assert.equal(m, "Oi, Ana! Vi que a Casa X abriu a segunda unidade. O que mudou na rotina da equipe?");
});

test("abertura própria: usa {pergunta} ou acrescenta no fim", () => {
  assert.equal(mensagem({ ...p, pergunta: "Como foi?" }, "Olá {nome}. {pergunta}"), "Olá Ana. Como foi?");
  assert.equal(mensagem({ ...p, pergunta: "Como foi?" }, "Olá {nome}."), "Olá Ana.\n\nComo foi?");
});

test("edição aceita pergunta, segunda pergunta e resumo", () => {
  assert.deepEqual(lerEdicao({ pergunta: " A? ", segunda_pergunta: "B?", resumo: "" }), { pergunta: "A?", segunda_pergunta: "B?", resumo: null });
});
