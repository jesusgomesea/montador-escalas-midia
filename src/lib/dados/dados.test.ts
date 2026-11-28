// Testa armazém, contas e login contra um servidor do Blobs de verdade (em pasta temporária).
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { iniciarBlobsLocal } from "../../../scripts/blobs-local.ts";
import type { Store } from "@netlify/blobs";
import { alterar, armazem, Conflito, criar, ler, salvar, usarArmazem } from "./armazem.ts";
import { atualizarUsuario, criarUsuario, existeAlgumUsuario, listarUsuarios, publico } from "./usuarios.ts";
import { autenticar, MAX_TENTATIVAS, usuarioDaSessao } from "../auth/login.ts";
import { criarToken, lerToken } from "../auth/sessao.ts";
import { pode } from "../auth/permissoes.ts";

let pasta = "";
let servidor: Awaited<ReturnType<typeof iniciarBlobsLocal>>;

before(async () => {
  pasta = await mkdtemp(path.join(tmpdir(), "blobs-teste-"));
  servidor = await iniciarBlobsLocal({ porta: 0, pasta });
  process.env.BLOBS_LOCAL_URL = servidor.url;
  process.env.SESSAO_SECRET = "x".repeat(40);
});
after(async () => {
  await servidor.parar();
  await rm(pasta, { recursive: true, force: true });
});

test("gravação condicional: o segundo a salvar recebe Conflito", async () => {
  assert.equal(await criar("teste/a", { n: 1 }), true);
  assert.equal(await criar("teste/a", { n: 2 }), false); // já existe
  const r1 = (await ler<{ n: number }>("teste/a"))!;
  const r2 = (await ler<{ n: number }>("teste/a"))!;
  await salvar("teste/a", { n: 10 }, r1.etag);
  await assert.rejects(salvar("teste/a", { n: 20 }, r2.etag), Conflito);
  assert.equal((await ler<{ n: number }>("teste/a"))!.dados.n, 10);
});

test("alterar reaplica sobre a versão nova quando há disputa", async () => {
  // Outra pessoa salva bem no meio da primeira tentativa; alterar deve ler de novo e reaplicar.
  // (Disputa em sequência: o servidor local não é atômico para gravações no mesmo instante;
  // o Blobs do Netlify é.)
  await criar("teste/contador", { n: 0 });
  const real = armazem();
  let primeira = true;
  const comIntruso = new Proxy(real, {
    get(alvo, prop) {
      if (prop === "setJSON")
        return async (...args: Parameters<Store["setJSON"]>) => {
          if (primeira) {
            primeira = false;
            await alvo.setJSON(args[0], { n: 100 }); // a outra pessoa salva antes
          }
          return alvo.setJSON(...args);
        };
      const v = Reflect.get(alvo, prop);
      return typeof v === "function" ? v.bind(alvo) : v;
    },
  });
  usarArmazem(comIntruso);
  try {
    const r = await alterar<{ n: number }>("teste/contador", (c) => ({ n: c.n + 1 }));
    assert.equal(r.n, 101); // reaplicou sobre o 100, não perdeu a gravação da outra pessoa
  } finally {
    usarArmazem(null);
  }
});

test("contas: cria, gera login, não repete, não expõe o hash", async () => {
  assert.equal(await existeAlgumUsuario(), false);
  const a = await criarUsuario({ nome: "Cláudio Ribeiro Silva", papel: "admin", senha: "senha-forte-1" });
  assert.equal(a.usuario, "claudio.silva");
  assert.match(a.senhaHash, /^scrypt\$/);
  const b = await criarUsuario({ nome: "Claudio Ribeiro Silva", papel: "lider", senha: "senha-forte-2" });
  assert.equal(b.usuario, "claudio.r.silva");
  await assert.rejects(criarUsuario({ nome: "X", usuario: "claudio.silva", papel: "lider", senha: "12345678" }), /já existe/);
  await assert.rejects(criarUsuario({ nome: "Ana Souza", papel: "lider", senha: "curta" }), /8 caracteres/);
  assert.equal((await listarUsuarios()).length, 2);
  assert.ok(!("senhaHash" in publico(a)));
});

test("login: senha certa entra, errada não, e bloqueia após 5 erros", async () => {
  assert.equal((await autenticar("Claudio.Silva", "senha-forte-1")).ok, true);
  assert.deepEqual(await autenticar("claudio.silva", "errada"), { ok: false, erro: "credenciais" });
  assert.deepEqual(await autenticar("ninguem.aqui", "qualquer1"), { ok: false, erro: "credenciais" });
  for (let i = 1; i < MAX_TENTATIVAS; i++) await autenticar("claudio.r.silva", "errada");
  assert.deepEqual(await autenticar("claudio.r.silva", "errada"), { ok: false, erro: "bloqueado" }); // 5º erro
  assert.deepEqual(await autenticar("claudio.r.silva", "senha-forte-2"), { ok: false, erro: "bloqueado" });
  // 16 minutos depois, volta a funcionar
  assert.equal((await autenticar("claudio.r.silva", "senha-forte-2", Date.now() + 16 * 60_000)).ok, true);
});

test("sessão: cookie adulterado ou vencido não vale; trocar senha derruba a sessão", async () => {
  const token = criarToken("claudio.silva", 1);
  assert.equal(lerToken(token)?.u, "claudio.silva");
  assert.equal(lerToken(token.replace(/^./, "A")), null);
  assert.equal(lerToken(token, Date.now() + 15 * 24 * 3600_000), null);
  assert.equal((await usuarioDaSessao(token))?.usuario, "claudio.silva");
  await atualizarUsuario("claudio.silva", { senha: "nova-senha-123" });
  assert.equal(await usuarioDaSessao(token), null);
  await atualizarUsuario("claudio.silva", { ativo: false });
  assert.deepEqual(await autenticar("claudio.silva", "nova-senha-123"), { ok: false, erro: "inativo" });
});

test("permissões: líder fecha semana mas não gerencia contas nem apaga", () => {
  assert.equal(pode("admin", "usuario", "criar"), true);
  assert.equal(pode("lider", "escala", "fechar"), true);
  assert.equal(pode("lider", "escala", "apagar"), false);
  assert.equal(pode("lider", "usuario", "ver"), false);
});
