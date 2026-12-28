import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { iniciarBlobsLocal } from "../../../scripts/blobs-local.ts";
import { pode, permissoesDe } from "../auth/permissoes.ts";
import { lerNomeArquivo } from "../pops.ts";
import { chaves, gravar } from "./armazem.ts";
import { lerConfigPermissoes, salvarConfigPermissoes } from "./permissoes.ts";
import { atualizarPop, conteudoDoPop, criarPop, lerPop, listarPops, removerPop } from "./pops.ts";

let pasta = "";
let servidor: Awaited<ReturnType<typeof iniciarBlobsLocal>>;
before(async () => {
  pasta = await mkdtemp(path.join(tmpdir(), "blobs-pops-"));
  servidor = await iniciarBlobsLocal({ porta: 0, pasta });
  process.env.BLOBS_LOCAL_URL = servidor.url;
});
after(async () => {
  await servidor.parar();
  await rm(pasta, { recursive: true, force: true });
});

const bytes = (inicio: string, tamanho = 64) => {
  const b = new Uint8Array(tamanho).map((_, i) => i * 37); // inclui bytes que não são texto
  b.set([...inicio].map((c) => c.charCodeAt(0)));
  return b.buffer;
};
const ficha = (titulo: string, codigo = "") => ({ titulo, codigo, versao: "1.0", descricao: "" });

test("nome do arquivo preenche código, título e versão", () => {
  assert.deepEqual(lerNomeArquivo("POP-MID-001 - Uso do portal de escalas (v1.2).pptx"), { codigo: "POP-MID-001", titulo: "Uso do portal de escalas", versao: "1.2" });
  assert.deepEqual(lerNomeArquivo("Ligar o projetor.pdf"), { codigo: "", titulo: "Ligar o projetor", versao: "" });
});

test("POP: publica, abre igual ao enviado, troca o arquivo e remove sem deixar sobra", async () => {
  const original = bytes("%PDF-1.7", 3_000_000);
  const p = await criarPop(ficha(" Uso do portal ", "pop-mid-002"), { nome: "a.pdf", conteudo: original }, "Helena");
  await criarPop(ficha("Som", "POP-MID-001"), { nome: "b.pptx", conteudo: bytes("PK\x03\x04") }, "Helena");
  assert.deepEqual((await listarPops()).map((x) => x.codigo), ["POP-MID-001", "POP-MID-002"]);
  assert.deepEqual(Buffer.from((await conteudoDoPop((await lerPop(p.id))!))!), Buffer.from(original));

  // Só a ficha: o arquivo continua o mesmo.
  assert.equal((await atualizarPop(p.id, ficha("Portal"), null, "Helena")).arquivoId, p.arquivoId);
  const novo = await atualizarPop(p.id, { ...ficha("Portal"), versao: "2.0" }, { nome: "a.pptx", conteudo: bytes("PK\x03\x04") }, "Marcos");
  assert.equal(novo.tipo, "pptx");
  assert.equal((await chaves(`pops-arquivos/${p.id}/`)).length, 1);

  await removerPop(p.id);
  assert.equal(await lerPop(p.id), null);
  assert.equal((await chaves(`pops-arquivos/${p.id}/`)).length, 0);
  assert.equal((await listarPops()).length, 1);
});

test("POP: recusa outro tipo, extensão trocada, arquivo grande, sem título e id inventado", async () => {
  const antes = (await chaves("pops")).length;
  await assert.rejects(criarPop(ficha("X"), { nome: "a.html", conteudo: bytes("<html>") }, "x"), /PDF ou PowerPoint/);
  await assert.rejects(criarPop(ficha("X"), { nome: "a.pdf", conteudo: bytes("<html>") }, "x"), /PDF ou PowerPoint/);
  await assert.rejects(criarPop(ficha("X"), { nome: "a.pdf", conteudo: bytes("%PDF-", 4 * 1024 * 1024 + 1) }, "x"), /4 MB/);
  await assert.rejects(criarPop(ficha("  "), { nome: "a.pdf", conteudo: bytes("%PDF-") }, "x"), /título/);
  await assert.rejects(atualizarPop("../usuarios/x", ficha("X"), null, "x"), /não existe/);
  assert.equal(await lerPop("../usuarios/x"), null);
  assert.equal((await chaves("pops")).length, antes);
});

test("permissões ajustadas antes dos POPs: todos leem; depois, vale o que o Admin marcar", async () => {
  const quem = async () => ({ permissoes: permissoesDe("voluntario", (await lerConfigPermissoes())?.papeis) });
  await gravar("config/permissoes", { papeis: { lider: { escala: ["ver"] }, voluntario: { pessoal: ["ver"] } }, atualizadoEm: "", atualizadoPor: "x" });
  assert.equal(pode(await quem(), "pop", "ver"), true);
  assert.equal(pode(await quem(), "pop", "publicar"), false);
  await salvarConfigPermissoes({ lider: {}, voluntario: { pessoal: ["ver"] } }, "x");
  assert.equal(pode(await quem(), "pop", "ver"), false);
});
