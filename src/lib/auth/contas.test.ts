import { test } from "node:test";
import assert from "node:assert/strict";
import { motivoRecusa } from "./contas.ts";

const contas = [
  { usuario: "ana.admin", papel: "admin" as const, ativo: true },
  { usuario: "bia.admin", papel: "admin" as const, ativo: false },
  { usuario: "caio.lider", papel: "lider" as const, ativo: true },
];

test("ninguém se bloqueia nem se rebaixa", () => {
  assert.match(motivoRecusa(contas, "ana.admin", "ana.admin", { ativo: false })!, /própria conta/);
  assert.match(motivoRecusa(contas, "ana.admin", "ana.admin", { papel: "lider" })!, /próprio papel/);
  assert.equal(motivoRecusa(contas, "ana.admin", "ana.admin", { senha: "nova-senha-1" }), null);
});

test("último Admin ativo é protegido; com outro Admin ativo, pode", () => {
  // bia é admin mas está bloqueada: ana é a única ativa
  assert.match(motivoRecusa(contas, "x", "ana.admin", { ativo: false })!, /única conta de Admin/);
  const comOutro = contas.map((c) => (c.usuario === "bia.admin" ? { ...c, ativo: true } : c));
  assert.equal(motivoRecusa(comOutro, "bia.admin", "ana.admin", { ativo: false }), null);
  assert.equal(motivoRecusa(comOutro, "bia.admin", "ana.admin", { papel: "lider" }), null);
});

test("mudanças em líderes e promoções são livres", () => {
  assert.equal(motivoRecusa(contas, "ana.admin", "caio.lider", { ativo: false }), null);
  assert.equal(motivoRecusa(contas, "ana.admin", "caio.lider", { papel: "admin" }), null);
  assert.equal(motivoRecusa(contas, "ana.admin", "bia.admin", { ativo: true }), null);
  assert.equal(motivoRecusa(contas, "ana.admin", "ninguem", { ativo: true }), "Conta não encontrada.");
});

test("quem gerencia contas sem ser Admin nunca chega a Admin", () => {
  const contas = [
    { usuario: "adm", papel: "admin" as const, ativo: true },
    { usuario: "lider", papel: "lider" as const, ativo: true },
    { usuario: "vol", papel: "voluntario" as const, ativo: true },
  ];
  assert.match(motivoRecusa(contas, "lider", "adm", { senha: "12345678" }, false)!, /contas de Admin/);
  assert.match(motivoRecusa(contas, "lider", "vol", { papel: "admin" }, false)!, /papel de Admin/);
  assert.match(motivoRecusa(contas, "lider", "lider", { papel: "voluntario" }, false)!, /próprio papel/);
  assert.equal(motivoRecusa(contas, "lider", "vol", { papel: "lider" }, false), null);
  assert.equal(motivoRecusa(contas, "lider", "vol", { ativo: false }, false), null);
  assert.equal(motivoRecusa(contas, "adm", "vol", { papel: "admin" }), null);
});
