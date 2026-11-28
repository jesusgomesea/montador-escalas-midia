import { test } from "node:test";
import assert from "node:assert/strict";
import { aindaValem, minhasVagas, ultimoDia } from "./minha.ts";
import { aplicarOperacao, trocaAutomatica, type SemanaDoc } from "./operacoes.ts";

function semana(id: string, extra: Partial<SemanaDoc> = {}): SemanaDoc {
  return {
    id,
    titulo: "ESCALA DA SEMANA",
    referencia: "",
    versiculo: "",
    evitarMesmoDia: true,
    status: "publicada",
    criadaPor: "ana",
    criadoEm: "2026-11-01T00:00:00Z",
    atualizadoEm: "2026-11-01T00:00:00Z",
    inicio: "2026-11-29", // domingo
    cultos: [
      {
        id: "c1",
        titulo: "Culto da Manhã",
        turno: "",
        dia: 0,
        disponiveis: ["eu", "bia", "caio"],
        vagas: [
          { id: "v1", rotulo: "🖥️", pessoaId: "eu", travada: false },
          { id: "v2", rotulo: "📸", pessoaId: "bia", travada: false },
        ],
      },
      {
        id: "c2",
        titulo: "Culto de Quarta",
        turno: "",
        dia: 3,
        disponiveis: ["eu"],
        vagas: [{ id: "v3", rotulo: "🖥️", pessoaId: "eu", travada: false }],
      },
    ],
    ...extra,
  };
}

test("ultimoDia e aindaValem: some o que acabou ou foi fechado", () => {
  assert.equal(ultimoDia({ inicio: "2026-11-29" }), "2026-12-05");
  assert.equal(ultimoDia({ tipo: "evento", inicio: "2026-12-10", fim: "2026-12-12" }), "2026-12-12");
  const lista = [
    semana("passada", { inicio: "2026-11-15" }),
    semana("atual"),
    semana("fechada", { status: "fechada" }),
    semana("semData", { inicio: undefined }),
  ];
  assert.deepEqual(aindaValem(lista, "2026-11-28").map((s) => s.id), ["atual", "semData"]);
});

test("minhasVagas: só publicadas, sem cultos que já passaram, com os colegas", () => {
  const vs = minhasVagas([semana("a"), semana("b", { status: "rascunho" })], "eu", "2026-11-30");
  assert.deepEqual(vs.map((v) => [v.cultoId, v.data]), [["c2", "2026-12-02"]]); // domingo 29 já passou
  const todas = minhasVagas([semana("a")], "eu", "2026-11-28");
  assert.equal(todas.length, 2);
  assert.deepEqual(todas[0].colegas, [{ rotulo: "📸", pessoaId: "bia" }]);
});

test("liberarVaga: tira a pessoa daquela vaga e sorteia outra, sem mexer nas outras vagas dela", () => {
  const pessoas = ["eu", "bia", "caio"].map((id) => ({ id, nome: id, habilidades: [] }));
  const { semana: s, trocas } = aplicarOperacao(
    semana("a"),
    { tipo: "liberarVaga", cultoId: "c1", vagaId: "v1", pessoaId: "eu" },
    { pessoas, hist: {}, novoId: () => "x", rand: () => 0 },
  );
  assert.equal(s.cultos[0].vagas[0].pessoaId, "caio"); // bia já está no culto
  assert.ok(!s.cultos[0].disponiveis.includes("eu"));
  assert.equal(s.cultos[1].vagas[0].pessoaId, "eu"); // quarta continua
  assert.deepEqual(trocas, [{ cultoId: "c1", vagaId: "v1", saiu: "eu", entrou: "caio" }]);
  assert.throws(() =>
    aplicarOperacao(semana("a"), { tipo: "liberarVaga", cultoId: "c1", vagaId: "v2", pessoaId: "eu" }, { pessoas, hist: {}, novoId: () => "x" }),
  );
});

test("troca automática: só com alguém marcado no culto que faça a função", () => {
  const ctx = (habilidades: Record<string, string[]> = {}) => ({
    pessoas: ["eu", "bia", "caio"].map((id) => ({ id, nome: id, habilidades: habilidades[id] ?? [] })),
    hist: {},
    novoId: () => "x",
    rand: () => 0,
  });
  const alvo = { cultoId: "c1", vagaId: "v1", pessoaId: "eu" };

  // caio está marcado e livre no culto: troca na hora
  const r = trocaAutomatica(semana("a"), alvo, ctx());
  assert.equal(r?.troca.entrou, "caio");
  assert.equal(r?.semana.cultos[0].vagas[0].pessoaId, "caio");

  // só o próprio voluntário marcado na quarta: ninguém para substituir
  assert.equal(trocaAutomatica(semana("a"), { cultoId: "c2", vagaId: "v3", pessoaId: "eu" }, ctx()), null);

  // caio está marcado, mas só faz fotos (📸): não assume a projeção (🖥️)
  assert.equal(trocaAutomatica(semana("a"), alvo, ctx({ caio: ["📸"] })), null);

  // escala ainda em rascunho: não é troca, o líder ainda está montando
  assert.equal(trocaAutomatica(semana("a", { status: "rascunho" }), alvo, ctx()), null);
});