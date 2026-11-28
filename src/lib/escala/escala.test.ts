// Rodar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { sortear, removerPessoa, fecharSemana, textoWhatsApp, type Pessoa, type Semana } from "./sorteio.ts";
import { gerarUsuario } from "./usuario.ts";

const pessoas: Pessoa[] = ["Ana", "Bia", "Caio", "Davi"].map((n, i) => ({ id: "p" + i, nome: n, habilidades: [] }));
pessoas[3].habilidades = ["📸"];
const ids = pessoas.map((p) => p.id);
const semana: Semana = {
  titulo: "ESCALA DA SEMANA", referencia: "Salmos 37:5", versiculo: "Entrega o teu caminho ao Senhor", evitarMesmoDia: true,
  cultos: [
    { id: "c1", titulo: "Quarta", turno: "", dia: 3, disponiveis: ids, vagas: [
      { id: "v1", rotulo: "🖥️", pessoaId: null, travada: false }, { id: "v2", rotulo: "📸", pessoaId: null, travada: false }] },
    { id: "c2", titulo: "Sábado", turno: "1º turno - 8h30", dia: 6, disponiveis: ["p0", "p1"], vagas: [
      { id: "v3", rotulo: "🖥️", pessoaId: "p1", travada: true }] },
  ],
};

test("ninguém repete no culto e vaga travada não muda", () => {
  for (let i = 0; i < 50; i++) {
    const s = sortear(semana, pessoas, {});
    const [a, b] = s.cultos[0].vagas.map((v) => v.pessoaId);
    assert.notEqual(a, b);
    assert.equal(s.cultos[1].vagas[0].pessoaId, "p1");
    assert.notEqual(a, "p3"); // Davi só faz 📸
  }
});

test("só sorteia entre os disponíveis", () => {
  const s = sortear({ ...semana, cultos: [{ ...semana.cultos[1], vagas: [{ id: "x", rotulo: "🖥️", pessoaId: null, travada: false }] }] }, pessoas, {});
  assert.ok(["p0", "p1"].includes(s.cultos[0].vagas[0].pessoaId!));
});

test("troca automática tira a pessoa e devolve as trocas", () => {
  const { semana: s, trocas } = removerPessoa(semana, pessoas, {}, "p1");
  assert.equal(s.cultos[1].vagas[0].pessoaId, "p0");
  assert.deepEqual(trocas, [{ cultoId: "c2", vagaId: "v3", saiu: "p1", entrou: "p0" }]);
  assert.ok(!s.cultos[1].disponiveis.includes("p1"));
});

test("fechar semana: peso antigo × 0,5 + semana", () => {
  assert.equal(fecharSemana(semana, pessoas, { p1: 2 }).p1, 2);
});

test("texto no formato do WhatsApp", () => {
  const t = textoWhatsApp(semana, pessoas);
  assert.match(t, /^\*ESCALA DA SEMANA\*\n\| Salmos 37:5/);
  assert.match(t, /Sábado\n\| 1º turno - 8h30\n🖥️: Bia/);
  // Sem referência/versículo, não sobram linhas vazias ou aspas soltas.
  const vazio = textoWhatsApp({ ...semana, referencia: "", versiculo: " " }, pessoas);
  assert.match(vazio, /^\*ESCALA DA SEMANA\*\n\nQuarta\n/);
  assert.ok(!vazio.includes("“”"));
});

test("texto do WhatsApp de evento: período e um título por dia", () => {
  const ev: Semana = {
    tipo: "evento", titulo: "ACAMPAMENTO JOVEM", referencia: "", versiculo: "", inicio: "2027-01-15", fim: "2027-01-16", evitarMesmoDia: true,
    cultos: [
      { id: "a", titulo: "Abertura", turno: "20h", dia: 0, data: "2027-01-15", disponiveis: [], vagas: [{ id: "x", rotulo: "🖥️", pessoaId: "p0", travada: false }] },
      { id: "b", titulo: "Manhã", turno: "9h", dia: 1, data: "2027-01-16", disponiveis: [], vagas: [{ id: "y", rotulo: "📸", pessoaId: null, travada: false }] },
    ],
  };
  const t = textoWhatsApp(ev, pessoas);
  assert.match(t, /^\*ACAMPAMENTO JOVEM\*\n📅 15 a 16\/01\n/);
  assert.match(t, /━━ SEXTA, 15\/01 ━━\*\nAbertura\n\| 20h\n🖥️: Ana/);
  assert.match(t, /━━ SÁBADO, 16\/01 ━━\*\nManhã\n\| 9h\n📸: —/);
});

test("gerador de usuário", () => {
  assert.equal(gerarUsuario("Claudio Ribeiro Silva", []), "claudio.silva");
  assert.equal(gerarUsuario("Eluan de Jesus Gomes Alencar", []), "eluan.alencar");
  assert.equal(gerarUsuario("Cláudio Ribeiro Silva", ["claudio.silva"]), "claudio.r.silva");
  assert.equal(gerarUsuario("Claudio Silva", ["claudio.silva"]), "claudio.silva2");
});
