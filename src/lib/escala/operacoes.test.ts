import { test } from "node:test";
import assert from "node:assert/strict";
import { aplicarOperacao, ErroEscala, type Contexto, type SemanaDoc } from "./operacoes.ts";

let n = 0;
const ctx: Contexto = {
  pessoas: ["Ana", "Bia", "Caio"].map((nome, i) => ({ id: "p" + i, nome, habilidades: [] })),
  hist: {},
  novoId: () => "id" + n++,
};

function base(): SemanaDoc {
  return {
    id: "s1", titulo: "ESCALA", referencia: "Sl 37:5", versiculo: "Entrega", evitarMesmoDia: true,
    status: "rascunho", criadaPor: "eluan.alencar", criadoEm: "", atualizadoEm: "", cultos: [],
  };
}

/** Aplica várias operações em sequência. */
function montar(...ops: Parameters<typeof aplicarOperacao>[1][]) {
  return ops.reduce((s, op) => aplicarOperacao(s, op, ctx).semana, base());
}

test("monta culto e vagas; disponíveis começam vazios", () => {
  const s = montar({ tipo: "addCulto", titulo: "Domingo", turno: "9h", dia: 0 });
  const c = s.cultos[0];
  assert.deepEqual(c.disponiveis, []);
  const s2 = aplicarOperacao(s, { tipo: "addVaga", cultoId: c.id, rotulo: "🖥️" }, ctx).semana;
  assert.equal(s2.cultos[0].vagas[0].rotulo, "🖥️");
  assert.throws(() => aplicarOperacao(s, { tipo: "addCulto", titulo: " ", turno: "", dia: 0 }, ctx), ErroEscala);
});

test("sorteia só entre marcados; escolha manual trava a vaga", () => {
  let s = montar({ tipo: "addCulto", titulo: "Domingo", turno: "", dia: 0 });
  const c = s.cultos[0].id;
  s = aplicarOperacao(s, { tipo: "addVaga", cultoId: c, rotulo: "🖥️" }, ctx).semana;
  s = aplicarOperacao(s, { tipo: "addVaga", cultoId: c, rotulo: "📸" }, ctx).semana;
  const [v1, v2] = s.cultos[0].vagas.map((v) => v.id);
  s = aplicarOperacao(s, { tipo: "disponivel", cultoId: c, pessoaId: "p0", marcado: true }, ctx).semana;
  s = aplicarOperacao(s, { tipo: "disponivel", cultoId: c, pessoaId: "p2", marcado: true }, ctx).semana;
  s = aplicarOperacao(s, { tipo: "definirVaga", cultoId: c, vagaId: v1, pessoaId: "p2" }, ctx).semana;
  assert.equal(s.cultos[0].vagas[0].travada, true);
  assert.throws(() => aplicarOperacao(s, { tipo: "definirVaga", cultoId: c, vagaId: v2, pessoaId: "p2" }, ctx), /outra vaga/);
  for (let i = 0; i < 20; i++) {
    const r = aplicarOperacao(s, { tipo: "sortear" }, ctx).semana;
    assert.equal(r.cultos[0].vagas[0].pessoaId, "p2"); // travada não muda
    assert.equal(r.cultos[0].vagas[1].pessoaId, "p0"); // único outro marcado
  }
});

test("depois de publicada: não sorteia tudo de novo, mas registra trocas", () => {
  let s = montar({ tipo: "addCulto", titulo: "Quarta", turno: "", dia: 3 });
  const c = s.cultos[0].id;
  s = aplicarOperacao(s, { tipo: "addVaga", cultoId: c, rotulo: "🖥️" }, ctx).semana;
  s = aplicarOperacao(s, { tipo: "disponivelTodos", cultoId: c, marcado: true }, ctx).semana;
  s = aplicarOperacao(s, { tipo: "definirVaga", cultoId: c, vagaId: s.cultos[0].vagas[0].id, pessoaId: "p1" }, ctx).semana;
  s = { ...s, status: "publicada" };
  assert.throws(() => aplicarOperacao(s, { tipo: "sortear" }, ctx), /publicada/);
  const r = aplicarOperacao(s, { tipo: "naoPode", pessoaId: "p1" }, ctx);
  assert.equal(r.trocas.length, 1);
  assert.equal(r.trocas[0].saiu, "p1");
  assert.notEqual(r.semana.cultos[0].vagas[0].pessoaId, "p1");
  assert.ok(!r.semana.cultos[0].disponiveis.includes("p1"));
});

test("semana fechada não aceita alteração", () => {
  const s = { ...base(), status: "fechada" as const };
  assert.throws(() => aplicarOperacao(s, { tipo: "editarSemana", campos: { titulo: "x" } }, ctx), /fechada/);
});
