import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { iniciarBlobsLocal } from "../../../scripts/blobs-local.ts";
import { situacaoPrimeiroAcesso, usarPrimeiroAcesso } from "./primeiro-acesso.ts";
import { apagar } from "../dados/armazem.ts";

let pasta = "";
let servidor: Awaited<ReturnType<typeof iniciarBlobsLocal>>;
before(async () => {
  pasta = await mkdtemp(path.join(tmpdir(), "blobs-primeiro-"));
  servidor = await iniciarBlobsLocal({ porta: 0, pasta });
  process.env.BLOBS_LOCAL_URL = servidor.url;
});
after(async () => {
  await servidor.parar();
  await rm(pasta, { recursive: true, force: true });
});

test("primeiro acesso: desligado sem código, cria uma vez só, e trava para sempre", async () => {
  delete process.env.PRIMEIRO_ACESSO_CODIGO;
  assert.equal(await situacaoPrimeiroAcesso(), "desligado");
  process.env.PRIMEIRO_ACESSO_CODIGO = "curto";
  assert.equal(await situacaoPrimeiroAcesso(), "desligado"); // código fraco não liga
  process.env.PRIMEIRO_ACESSO_CODIGO = "codigo-secreto-bem-longo";
  assert.equal(await situacaoPrimeiroAcesso(), "disponivel");

  await assert.rejects(usarPrimeiroAcesso("errado", { nome: "Ana Souza", senha: "senha-forte-1" }), /incorreto/);
  // Dado inválido não queima o primeiro acesso.
  await assert.rejects(usarPrimeiroAcesso("codigo-secreto-bem-longo", { nome: "Ana Souza", senha: "curta" }), /8 caracteres/);
  assert.equal(await situacaoPrimeiroAcesso(), "disponivel");

  const u = await usarPrimeiroAcesso(" codigo-secreto-bem-longo ", { nome: "Ana Souza", senha: "senha-forte-1" });
  assert.equal(u.papel, "admin");
  assert.equal(u.usuario, "ana.souza");
  assert.equal(await situacaoPrimeiroAcesso(), "encerrado");
  await assert.rejects(usarPrimeiroAcesso("codigo-secreto-bem-longo", { nome: "Bia Lima", senha: "senha-forte-2" }), /não está disponível/);

  // Mesmo apagando a conta, não reabre.
  await apagar("usuarios/ana.souza");
  assert.equal(await situacaoPrimeiroAcesso(), "encerrado");
});

test("primeiro acesso: 5 códigos errados bloqueiam", async () => {
  await apagar("config/primeiro-acesso");
  for (let i = 0; i < 5; i++) await usarPrimeiroAcesso("errado", { nome: "X Y", senha: "senha-forte-1" }).catch(() => {});
  await assert.rejects(usarPrimeiroAcesso("codigo-secreto-bem-longo", { nome: "Bia Lima", senha: "senha-forte-2" }), /Aguarde/);
});
