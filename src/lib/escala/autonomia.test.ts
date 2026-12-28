// Treinamento, quem falta confirmar, lembretes do dia e checklist.
import { test } from "node:test";
import assert from "node:assert/strict";
import { limparChecklist, totalItens } from "./checklist.ts";
import { minhasVagas } from "./minha.ts";
import { aplicarOperacao, type Contexto, type SemanaDoc } from "./operacoes.ts";
import { faltamConfirmar, lembretesDoDia } from "./pendencias.ts";
import { faz, textoWhatsApp, type Vaga } from "./sorteio.ts";

const vaga = (id: string, funcaoId: string, extra: Partial<Vaga> = {}): Vaga => ({ id, rotulo: "🖥️", funcaoId, pessoaId: null, travada: false, ...extra });
const semana = (vagas: Vaga[], disponiveis: string[], extra: Partial<SemanaDoc> = {}): SemanaDoc => ({
  id: "s", titulo: "ESCALA", referencia: "", versiculo: "", evitarMesmoDia: true, status: "rascunho", criadaPor: "x", criadoEm: "", atualizadoEm: "",
  inicio: "2026-12-13", cultos: [{ id: "c", titulo: "Culto", turno: "19h", dia: 0, vagas, disponiveis }], ...extra,
});
const ctx: Contexto = {
  pessoas: [
    { id: "ana", nome: "Ana", habilidades: ["proj"] },
    { id: "bia", nome: "Bia", habilidades: ["foto"], emTreinamento: ["proj"] },
    { id: "novo", nome: "Novo", habilidades: [], emTreinamento: ["proj"] },
  ],
  hist: {},
  novoId: () => "n",
};
const v0 = (s: SemanaDoc) => s.cultos[0].vagas[0];

test("quem está em treinamento não faz a função sozinho; sem dominar nenhuma, não faz nada sozinho", () => {
  const [ana, bia, novo] = ctx.pessoas;
  assert.equal(faz(ana, vaga("v", "proj")), true);
  assert.equal(faz(bia, vaga("v", "proj")), false);
  assert.equal(faz(bia, vaga("v", "foto")), true);
  assert.equal(faz(novo, vaga("v", "foto")), false);
});

test("sorteio: titular experiente com um aprendiz junto", () => {
  const r = aplicarOperacao(semana([vaga("v", "proj")], ["ana", "novo"]), { tipo: "sortear" }, ctx).semana;
  assert.equal(v0(r).pessoaId, "ana");
  assert.equal(v0(r).aprendizId, "novo");
  assert.match(textoWhatsApp(r, ctx.pessoas), /Ana \+ Novo \(em treinamento\)/);
});

test("sorteio: sem ninguém experiente, a vaga fica vazia em vez de ir para quem treina", () => {
  const r = aplicarOperacao(semana([vaga("v", "proj")], ["bia", "novo"]), { tipo: "sortear" }, ctx).semana;
  assert.equal(v0(r).pessoaId, null);
  assert.equal(v0(r).aprendizId, undefined);
});

test("aprendiz só entra se marcou que pode e não respeita vaga travada só no sorteio", () => {
  const sem = aplicarOperacao(semana([vaga("v", "proj")], ["ana"]), { tipo: "sortear" }, ctx).semana;
  assert.equal(v0(sem).aprendizId, undefined);
  const travada = semana([vaga("v", "proj", { pessoaId: "ana", travada: true })], ["ana", "novo"]);
  assert.equal(v0(aplicarOperacao(travada, { tipo: "sortear" }, ctx).semana).aprendizId, undefined);
  assert.equal(v0(aplicarOperacao(travada, { tipo: "definirAprendiz", cultoId: "c", vagaId: "v", pessoaId: "novo" }, ctx).semana).aprendizId, "novo");
});

test("definir aprendiz: recusa quem não treina a função e vaga sem titular", () => {
  const op = (pessoaId: string) => ({ tipo: "definirAprendiz" as const, cultoId: "c", vagaId: "v", pessoaId });
  assert.throws(() => aplicarOperacao(semana([vaga("v", "proj", { pessoaId: "bia" })], []), op("ana"), ctx), /não está em treinamento/);
  assert.throws(() => aplicarOperacao(semana([vaga("v", "proj")], []), op("novo"), ctx), /não fica sozinho/);
});

test("titular sai sem substituto: o aprendiz não fica sozinho; aprendiz que não pode só sai", () => {
  const s = semana([vaga("v", "proj", { pessoaId: "ana", aprendizId: "novo" })], ["ana", "novo"], { status: "publicada" });
  const a = aplicarOperacao(s, { tipo: "naoPode", pessoaId: "ana" }, ctx).semana;
  assert.deepEqual([v0(a).pessoaId, v0(a).aprendizId], [null, undefined]);
  const b = aplicarOperacao(s, { tipo: "naoPode", pessoaId: "novo" }, ctx);
  assert.deepEqual([v0(b.semana).pessoaId, v0(b.semana).aprendizId, b.trocas.length], ["ana", undefined, 0]);
});

test("minha escala: aprendiz vê a vaga e o titular; titular vê quem acompanha", () => {
  const s = semana([vaga("v", "proj", { pessoaId: "ana", aprendizId: "novo" })], [], { status: "publicada" });
  const [n] = minhasVagas([s], "novo", "2026-12-13");
  assert.equal(n.aprendiz, true);
  assert.equal(n.colegas[0].pessoaId, "ana");
  assert.equal(minhasVagas([s], "ana", "2026-12-13")[0].acompanhanteId, "novo");
});

const publicada = semana([vaga("v1", "proj", { pessoaId: "ana", aprendizId: "novo" }), vaga("v2", "foto", { pessoaId: "bia" })], [], { status: "publicada" });

test("faltam confirmar: só publicada, futura, sem confirmação e sem pedido de troca", () => {
  const quem = (...a: Parameters<typeof faltamConfirmar>) => faltamConfirmar(...a).map((p) => p.pessoaId);
  assert.deepEqual(quem([publicada], new Set(), "2026-12-13"), ["ana", "bia"]);
  assert.deepEqual(quem([publicada], new Set(["s:v1"]), "2026-12-13"), ["bia"]);
  assert.deepEqual(quem([publicada], new Set(["s:v1"]), "2026-12-13", new Set(["s:v2"])), []);
  assert.deepEqual(quem([publicada], new Set(), "2026-12-14"), []);
  assert.deepEqual(quem([{ ...publicada, status: "rascunho" }], new Set(), "2026-12-13"), []);
});

test("lembretes: véspera para todos, confirmação até 3 dias antes, um por pessoa", () => {
  const de = (dia: string, conf = new Set<string>()) => Object.fromEntries(lembretesDoDia([publicada], conf, dia).map((l) => [l.pessoaId, l.titulo]));
  assert.deepEqual(de("2026-12-09"), {});
  assert.deepEqual(de("2026-12-10", new Set(["s:v1"])), { bia: "Confirme que viu sua escala" });
  assert.deepEqual(de("2026-12-12", new Set(["s:v1", "s:v2"])), { ana: "Você serve amanhã", novo: "Você serve amanhã", bia: "Você serve amanhã" });
  assert.match(lembretesDoDia([publicada], new Set(), "2026-12-12").find((l) => l.pessoaId === "ana")!.texto, /Falta confirmar/);
});

test("checklist: limpa marcadores, vazios e repetidos", () => {
  const c = limparChecklist({ antes: ["- Ligar o projetor", "", "Ligar o projetor", "2. Testar o som"], depois: ["Desligar"], outro: ["x"] });
  assert.deepEqual(c, { antes: ["Ligar o projetor", "Testar o som"], durante: [], depois: ["Desligar"] });
  assert.equal(totalItens(c), 3);
  assert.throws(() => limparChecklist({ antes: Array.from({ length: 21 }, (_, i) => `i${i}`) }), /no máximo 20/);
});
