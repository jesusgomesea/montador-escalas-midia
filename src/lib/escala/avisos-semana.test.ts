import { test } from "node:test";
import assert from "node:assert/strict";
import { diaPorNome, lerTextoAvisos, separarHora, sugestoesParaSemana, textoDosAvisos, vagasParecidas } from "./avisos-semana.ts";

let n = 0;
const novoId = () => "a" + n++;

// Exemplo real, como é mandado no grupo (avisos dados no domingo 13/12/2026).
const EXEMPLO = `AVISOS:

- QUARTA: Quarta Profética

- SEXTA: Intercessão

- SÁBADO: Culto

- DOMINGO: EBD, ELCE, Escola de Batismo

- DOMINGO: Culto da Família`;

test("lê o texto do WhatsApp: datas seguintes ao dia dos avisos e escala sugerida", () => {
  const { itens, ignoradas } = lerTextoAvisos(EXEMPLO, "2026-12-13", novoId);
  assert.deepEqual(ignoradas, []);
  assert.deepEqual(
    itens.map((p) => [p.data, p.texto, p.escala]),
    [
      ["2026-12-16", "Quarta Profética", true],
      ["2026-12-18", "Intercessão", false],
      ["2026-12-19", "Culto", true],
      ["2026-12-20", "EBD, ELCE, Escola de Batismo", false],
      ["2026-12-20", "Culto da Família", true],
    ],
  );
});

test("dia da semana em vários jeitos, hora no texto e linhas sem dia", () => {
  assert.equal(diaPorNome("qua"), 3);
  assert.equal(diaPorNome("QUINTA-FEIRA"), 4);
  assert.equal(diaPorNome("Sáb"), 6);
  assert.equal(diaPorNome("Culto"), null);
  assert.deepEqual(separarHora("Culto da Família às 19h30"), { texto: "Culto da Família", hora: "19h30" });
  assert.deepEqual(separarHora("Vigília - 22:00"), { texto: "Vigília", hora: "22h" });
  assert.deepEqual(separarHora("EBD"), { texto: "EBD", hora: "" });
  const { itens, ignoradas } = lerTextoAvisos("*Sexta* - Vigília 22h\nTraga um amigo!", "2026-12-13", novoId);
  assert.deepEqual(itens.map((p) => [p.data, p.texto, p.hora]), [["2026-12-18", "Vigília", "22h"]]);
  assert.deepEqual(ignoradas, ["Traga um amigo!"]);
});

test("gera o texto no mesmo formato, em ordem de data", () => {
  const { itens } = lerTextoAvisos(EXEMPLO, "2026-12-13", novoId);
  assert.equal(
    textoDosAvisos([...itens.slice(1), itens[0]]),
    "AVISOS:\n\n- QUARTA: Quarta Profética\n\n- SEXTA: Intercessão\n\n- SÁBADO: Culto\n\n- DOMINGO: EBD, ELCE, Escola de Batismo\n\n- DOMINGO: Culto da Família",
  );
});

test("sugestões: só as com escala, dentro da semana, marcando as que já existem", () => {
  const { itens } = lerTextoAvisos(EXEMPLO, "2026-12-13", novoId);
  // Semana de 13/12: quarta e sábado (domingo 20 é da semana seguinte).
  const s1 = sugestoesParaSemana(itens, "2026-12-13", [{ titulo: "quarta profetica", dia: 3 }]);
  assert.deepEqual(s1.map((s) => [s.titulo, s.dia, s.jaExiste]), [["Quarta Profética", 3, true], ["Culto", 6, false]]);
  const s2 = sugestoesParaSemana(itens, "2026-12-20", []);
  assert.deepEqual(s2.map((s) => [s.titulo, s.dia]), [["Culto da Família", 0]]);
  assert.deepEqual(sugestoesParaSemana(itens, undefined, []), []);
});

test("vagas do culto novo vêm do culto parecido mais recente", () => {
  const anteriores = [
    { titulo: "Culto de Oração", dia: 3, vagas: [{ id: "1", rotulo: "🖥️", funcaoId: "f1", pessoaId: null, travada: false }] },
    { titulo: "CULTO DA FAMÍLIA", dia: 0, vagas: [{ id: "2", rotulo: "🎥", funcaoId: "f2", pessoaId: "x", travada: true }] },
  ];
  assert.deepEqual(vagasParecidas("Culto da Família", 0, anteriores), [{ rotulo: "🎥", funcaoId: "f2" }]);
  assert.deepEqual(vagasParecidas("Quarta Profética", 3, anteriores), [{ rotulo: "🖥️", funcaoId: "f1" }]);
  assert.deepEqual(vagasParecidas("Intercessão", 5, anteriores), []);
});

test("semana dos avisos: de segunda a domingo", async () => {
  const { proximaSegunda, segundaDaSemana } = await import("./avisos-semana.ts");
  assert.equal(proximaSegunda("2026-12-13"), "2026-12-14"); // domingo → amanhã
  assert.equal(proximaSegunda("2026-12-14"), "2026-12-21"); // segunda → a próxima
  assert.equal(proximaSegunda("2026-12-16"), "2026-12-21");
  assert.equal(segundaDaSemana("2026-12-20"), "2026-12-14");
  assert.equal(segundaDaSemana("2026-12-14"), "2026-12-14");
});
