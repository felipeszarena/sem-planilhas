import assert from "node:assert/strict";
import { test } from "node:test";
import { chavesDe, normPerfil, separarPorIdentidade } from "../lib/identidade.ts";

test("perfis em qualquer formato viram a mesma chave", () => {
  assert.equal(normPerfil("https://www.linkedin.com/in/Fulano-Silva/?utm=x"), "li:fulano-silva");
  assert.equal(normPerfil("br.linkedin.com/in/fulano-silva"), "li:fulano-silva");
  assert.equal(normPerfil("https://instagram.com/@estudio.x/"), "ig:estudio.x");
  assert.equal(normPerfil("@estudio.x"), "ig:estudio.x");
  assert.equal(normPerfil("https://instagram.com/p/ABC"), null);
});

test("mesma pessoa com nome de empresa diferente é repetida", () => {
  const base = [{ empresa: "Studio Ana", dominio: "https://www.ana.design/", contato_linkedin: "linkedin.com/in/ana-lima" }];
  const r = separarPorIdentidade(
    [
      { empresa: "Ana Lima Design", contato_linkedin: "https://br.linkedin.com/in/ana-lima/" },
      { empresa: "Outro", dominio: "ana.design" },
      { empresa: "Novo", contato_email: "x@gmail.com" },
      { empresa: "Novo 2", contato_email: "X@gmail.com " },
    ],
    base
  );
  assert.deepEqual(r.novos.map((x) => x.empresa), ["Novo"]);
  assert.deepEqual(r.repetidos.map((x) => x.chave.split(":")[0]), ["li", "dom", "email"]);
});

test("gmail não vira chave de domínio", () => {
  assert.ok(!chavesDe({ dominio: "gmail.com" }).some((k) => k.startsWith("dom:")));
});
