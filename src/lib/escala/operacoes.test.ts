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

test("vagas por função: rótulo vem da função e o sorteio respeita quem faz o quê", () => {
  const c2: Contexto = {
    ...ctx,
    funcoes: [{ id: "f-proj", emoji: "🖥️" }, { id: "f-foto", emoji: "📸" }],
    pessoas: [
      { id: "ana", nome: "Ana", habilidades: ["f-foto"] }, // só fotos
      { id: "bia", nome: "Bia", habilidades: [] }, // faz tudo
    ],
  };
  let s = aplicarOperacao(base(), { tipo: "addCulto", titulo: "Domingo", turno: "", dia: 0 }, c2).semana;
  const c = s.cultos[0].id;
  s = aplicarOperacao(s, { tipo: "addVaga", cultoId: c, funcaoId: "f-proj" }, c2).semana;
  assert.deepEqual([s.cultos[0].vagas[0].rotulo, s.cultos[0].vagas[0].funcaoId], ["🖥️", "f-proj"]);
  s = aplicarOperacao(s, { tipo: "disponivelTodos", cultoId: c, marcado: true }, c2).semana;
  for (let i = 0; i < 20; i++) {
    const r = aplicarOperacao(s, { tipo: "sortear" }, c2).semana;
    assert.equal(r.cultos[0].vagas[0].pessoaId, "bia"); // Ana não faz projeção
  }
  assert.throws(() => aplicarOperacao(s, { tipo: "addVaga", cultoId: c, funcaoId: "nao-existe" }, c2), /Função não encontrada/);
  // trocar a função da vaga
  s = aplicarOperacao(s, { tipo: "editarVaga", cultoId: c, vagaId: s.cultos[0].vagas[0].id, funcaoId: "f-foto" }, c2).semana;
  assert.equal(s.cultos[0].vagas[0].rotulo, "📸");
});

test("evento: cultos por dia, em ordem, sem sair do período", () => {
  let s: SemanaDoc = { ...base(), tipo: "evento", titulo: "Conferência", inicio: "2026-12-11", fim: "2026-12-13" };
  s = aplicarOperacao(s, { tipo: "addCulto", titulo: "Culto de domingo", turno: "18h", dia: 0, data: "2026-12-13" }, ctx).semana;
  s = aplicarOperacao(s, { tipo: "addCulto", titulo: "Abertura", turno: "19h30", dia: 0, data: "2026-12-11" }, ctx).semana;
  s = aplicarOperacao(s, { tipo: "addCulto", titulo: "Plenária", turno: "9h", dia: 0, data: "2026-12-12" }, ctx).semana;
  assert.deepEqual(s.cultos.map((c) => [c.titulo, c.dia]), [["Abertura", 0], ["Plenária", 1], ["Culto de domingo", 2]]);
  assert.throws(() => aplicarOperacao(s, { tipo: "addCulto", titulo: "X", turno: "", dia: 0, data: "2026-12-20" }, ctx), /dias do evento/);
  // mover a plenária para domingo reordena
  const pl = s.cultos[1].id;
  s = aplicarOperacao(s, { tipo: "editarCulto", cultoId: pl, campos: { data: "2026-12-13" } }, ctx).semana;
  assert.deepEqual(s.cultos.map((c) => c.titulo), ["Abertura", "Culto de domingo", "Plenária"]);
  // encurtar o evento com programação no domingo é recusado
  assert.throws(() => aplicarOperacao(s, { tipo: "editarSemana", campos: { fim: "2026-12-12" } }, ctx), /fora do novo período/);
  // subir "Culto de domingo" não passa por cima da Abertura (outro dia)
  const r = aplicarOperacao(s, { tipo: "moverCulto", cultoId: s.cultos[1].id, direcao: -1 }, ctx).semana;
  assert.equal(r.cultos[0].titulo, "Abertura");
});

test("dias habituais: marca por dia da semana, sem desmarcar e só quem configurou", () => {
  const c3: Contexto = { ...ctx, habituais: { p0: [0], p1: [3, 0], p2: [] } }; // Ana dom; Bia qua e dom; Caio sem configuração
  let s = montar({ tipo: "addCulto", titulo: "Domingo", turno: "", dia: 0 }, { tipo: "addCulto", titulo: "Quarta", turno: "", dia: 3 });
  s = aplicarOperacao(s, { tipo: "disponivel", cultoId: s.cultos[1].id, pessoaId: "p2", marcado: true }, c3).semana; // Caio marcado à mão
  s = aplicarOperacao(s, { tipo: "marcarHabituais" }, c3).semana;
  assert.deepEqual(s.cultos[0].disponiveis.sort(), ["p0", "p1"]);
  assert.deepEqual(s.cultos[1].disponiveis.sort(), ["p1", "p2"]); // Caio continua (não desmarca)
  // evento: usa o dia da semana da data
  let ev: SemanaDoc = { ...base(), tipo: "evento", inicio: "2026-12-02", fim: "2026-12-03" }; // qua e qui
  ev = aplicarOperacao(ev, { tipo: "addCulto", titulo: "Abertura", turno: "", dia: 0, data: "2026-12-02" }, c3).semana;
  ev = aplicarOperacao(ev, { tipo: "marcarHabituais" }, c3).semana;
  assert.deepEqual(ev.cultos[0].disponiveis, ["p1"]);
  assert.throws(() => aplicarOperacao(s, { tipo: "marcarHabituais" }, ctx), /dias habituais/);
});

test("semana fechada não aceita alteração", () => {
  const s = { ...base(), status: "fechada" as const };
  assert.throws(() => aplicarOperacao(s, { tipo: "editarSemana", campos: { titulo: "x" } }, ctx), /fechada/);
});
