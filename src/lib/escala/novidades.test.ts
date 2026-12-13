// Datas indisponíveis no sorteio, agenda (.ics), relatório de participação e limpeza de dados do voluntário.
import { test } from "node:test";
import assert from "node:assert/strict";
import { aplicarOperacao, ErroEscala, type Contexto, type SemanaDoc } from "./operacoes.ts";
import { gerarIcs, horaDoTurno } from "./agenda.ts";
import { participacao } from "./relatorio.ts";
import { limparIndisponibilidade, limparTelefone } from "../dados/escala.ts";

let n = 0;
const novoId = () => "id" + n++;
const pessoas = ["Ana", "Bia", "Caio"].map((nome, i) => ({ id: "p" + i, nome, habilidades: [] }));

// Semana que começa no domingo 13/12/2026: o culto de domingo cai em 13/12 e o de quarta em 16/12.
function semana(): SemanaDoc {
  return {
    id: "s1", titulo: "ESCALA", referencia: "", versiculo: "", evitarMesmoDia: true, inicio: "2026-12-13",
    status: "rascunho", criadaPor: "lider", criadoEm: "", atualizadoEm: "",
    cultos: [
      { id: "dom", titulo: "Domingo", turno: "19h", dia: 0, disponiveis: ["p0", "p1"], vagas: [{ id: "v1", rotulo: "🖥️", pessoaId: null, travada: false }] },
      { id: "qua", titulo: "Quarta", turno: "", dia: 3, disponiveis: [], vagas: [{ id: "v2", rotulo: "📸", pessoaId: null, travada: false }] },
    ],
  };
}
const ctx = (indisponiveis: Record<string, string[]> = {}, habituais: Record<string, number[]> = {}): Contexto => ({
  pessoas, hist: {}, novoId, indisponiveis, habituais, rand: () => 0,
});

test("sorteio não escolhe quem avisou que não pode naquela data", () => {
  for (let i = 0; i < 5; i++) {
    const { semana: s } = aplicarOperacao(semana(), { tipo: "sortear" }, ctx({ p0: ["2026-12-13"] }));
    assert.equal(s.cultos[0].vagas[0].pessoaId, "p1");
    assert.deepEqual(s.cultos[0].disponiveis, ["p1"]); // e sai dos disponíveis daquele culto
  }
});

test("marcar disponível numa data indisponível dá erro com o nome; marcar todos pula a pessoa", () => {
  const c = ctx({ p2: ["2026-12-16"] });
  assert.throws(() => aplicarOperacao(semana(), { tipo: "disponivel", cultoId: "qua", pessoaId: "p2", marcado: true }, c), (e) => e instanceof ErroEscala && /Caio avisou/.test(e.message));
  const { semana: s } = aplicarOperacao(semana(), { tipo: "disponivelTodos", cultoId: "qua", marcado: true }, c);
  assert.deepEqual(s.cultos[1].disponiveis, ["p0", "p1"]);
  // Em outra data a mesma pessoa pode.
  assert.doesNotThrow(() => aplicarOperacao(semana(), { tipo: "disponivel", cultoId: "dom", pessoaId: "p2", marcado: true }, c));
});

test("dias habituais não marcam quem avisou que não pode na data", () => {
  const { semana: s } = aplicarOperacao(semana(), { tipo: "marcarHabituais" }, ctx({ p1: ["2026-12-16"] }, { p1: [3], p2: [3] }));
  assert.deepEqual(s.cultos[1].disponiveis, ["p2"]);
});

test("hora do turno", () => {
  assert.deepEqual(horaDoTurno("19h"), { h: 19, m: 0 });
  assert.deepEqual(horaDoTurno("1º turno - 8h30"), { h: 8, m: 30 });
  assert.deepEqual(horaDoTurno("às 19:30"), { h: 19, m: 30 });
  assert.equal(horaDoTurno("Manhã"), null);
  assert.equal(horaDoTurno(""), null);
});

test(".ics: com hora vira compromisso com alarme; sem hora vira dia inteiro; texto escapado", () => {
  const ics = gerarIcs(
    [
      { uid: "a", titulo: "🖥️ Projeção · Culto, de domingo", descricao: "Linha 1\nLinha 2", data: "2026-12-13", turno: "19h" },
      { uid: "b", titulo: "Quarta", descricao: "", data: "2026-12-31", turno: "" },
    ],
    new Date("2026-12-01T12:00:00Z"),
  );
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART:20261213T190000\r\nDTEND:20261213T210000/);
  assert.match(ics, /TRIGGER:-PT2H/);
  assert.match(ics, /DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101/);
  assert.match(ics, /Culto\\, de domingo/);
  assert.match(ics, /Linha 1\\nLinha 2/);
  for (const linha of ics.split("\r\n")) assert.ok(new TextEncoder().encode(linha).length <= 75, `linha longa: ${linha}`);
});

test("relatório conta só publicadas/fechadas no período, por função, com última e próxima", () => {
  const pub: SemanaDoc = { ...semana(), status: "publicada" };
  pub.cultos[0].vagas[0].pessoaId = "p0"; // 13/12
  pub.cultos[1].vagas[0].pessoaId = "p0"; // 16/12
  const rascunho: SemanaDoc = { ...semana(), id: "s2", inicio: "2026-12-06" };
  rascunho.cultos[0].vagas[0].pessoaId = "p1";
  const vols = [
    { id: "p0", nome: "Ana", ativo: true },
    { id: "p1", nome: "Bia", ativo: true, indisponivel: [{ data: "2026-12-20" }, { data: "2026-11-01" }] },
    { id: "p2", nome: "Caio", ativo: false },
  ];
  const [ana, bia, caio] = participacao([pub, rascunho], vols, "2026-11-15", "2026-12-14", "2026-12-14");
  assert.equal(ana.escalas, 1); // 16/12 fica fora do período
  assert.deepEqual(ana.porFuncao, [{ rotulo: "🖥️", n: 1 }]);
  assert.equal(ana.ultima, "2026-12-13");
  assert.equal(ana.proxima, "2026-12-16");
  assert.equal(ana.disponivel, 1);
  assert.equal(bia.escalas, 0); // rascunho não conta
  assert.equal(bia.naoPodeProximas, 1);
  assert.equal(caio.nome, "Caio"); // inativo vai para o fim
});

test("limpeza de telefone e de datas indisponíveis", () => {
  assert.equal(limparTelefone("(86) 99999-1234"), "86999991234");
  assert.equal(limparTelefone("+55 86 3222-1234"), "8632221234");
  assert.equal(limparTelefone(""), "");
  assert.throws(() => limparTelefone("1234"), /Telefone inválido/);
  const lista = limparIndisponibilidade(
    [{ data: "2026-12-20", motivo: " Viagem " }, { data: "2026-12-18", motivo: "" }, { data: "2026-12-20", motivo: "outra" }, { data: "xx", motivo: "" }, { data: "2026-10-01", motivo: "" }],
    "2026-12-13",
  );
  assert.deepEqual(lista, [{ data: "2026-12-18", motivo: "" }, { data: "2026-12-20", motivo: "outra" }]);
});
