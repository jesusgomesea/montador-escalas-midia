import { test } from "node:test";
import assert from "node:assert/strict";
import { dataNaSemana, diasEntre, ehData, hoje, periodo, proximoDomingo, rotuloCurto, rotuloLongo, somarDias } from "./datas.ts";

test("datas: validação, soma e virada de mês/ano", () => {
  assert.equal(ehData("2026-12-07"), true);
  assert.equal(ehData("2026-02-30"), false);
  assert.equal(ehData("07/12/2026"), false);
  assert.equal(somarDias("2026-12-31", 1), "2027-01-01");
  assert.equal(somarDias("2027-03-01", -1), "2027-02-28");
});

test("datas: dias de um evento e rótulos", () => {
  assert.deepEqual(diasEntre("2026-12-11", "2026-12-13"), ["2026-12-11", "2026-12-12", "2026-12-13"]);
  assert.deepEqual(diasEntre("2026-12-13", "2026-12-11"), []);
  assert.equal(rotuloCurto("2026-12-11"), "Sex 11/12");
  assert.equal(rotuloLongo("2026-12-13"), "Domingo, 13/12");
  assert.equal(periodo("2026-12-11", "2026-12-13"), "11 a 13/12");
  assert.equal(periodo("2026-11-30", "2026-12-02"), "30/11 a 02/12");
  assert.equal(periodo("2026-12-07"), "07/12");
});

test("datas: semana a partir do domingo e fuso de Brasília", () => {
  assert.equal(proximoDomingo("2026-11-28"), "2026-11-29"); // sábado → domingo seguinte
  assert.equal(proximoDomingo("2026-11-29"), "2026-11-29"); // domingo → o próprio
  assert.equal(dataNaSemana("2026-11-29", 3), "2026-12-02"); // quarta daquela semana
  assert.equal(dataNaSemana("2026-11-29", 0), "2026-11-29");
  assert.equal(dataNaSemana(undefined, 3), undefined);
  // 01:00 UTC do dia 29 ainda é dia 28 em Brasília
  assert.equal(hoje(Date.UTC(2026, 10, 29, 1)), "2026-11-28");
});
