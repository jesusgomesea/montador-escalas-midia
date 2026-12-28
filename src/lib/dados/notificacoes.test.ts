import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { iniciarBlobsLocal } from "../../../scripts/blobs-local.ts";
import { atualizarUsuario, criarUsuario } from "./usuarios.ts";
import { atualizarVoluntario, criarFuncao, criarSemana, criarVoluntario, lerSemana, listarVoluntarios, removerFuncao, salvarSemana } from "./escala.ts";
import { autorizacaoLembretes, autorizado, enviarLembretes, inscreverAparelho, notificar, validarInscricao } from "./notificacoes.ts";

let pasta = "";
let servidor: Awaited<ReturnType<typeof iniciarBlobsLocal>>;
before(async () => {
  pasta = await mkdtemp(path.join(tmpdir(), "blobs-push-"));
  servidor = await iniciarBlobsLocal({ porta: 0, pasta });
  process.env.BLOBS_LOCAL_URL = servidor.url;
});
after(async () => {
  await servidor.parar();
  await rm(pasta, { recursive: true, force: true });
});

const keys = { p256dh: "B".repeat(87), auth: "a".repeat(22) };

test("inscrição: só aceita os serviços de notificação dos navegadores", () => {
  assert.equal(validarInscricao({ endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys }).keys.auth, keys.auth);
  assert.ok(validarInscricao({ endpoint: "https://web.push.apple.com/abc", keys }));
  for (const endpoint of ["http://fcm.googleapis.com/x", "https://fcm.googleapis.com.exemplo.com/x", "https://localhost/x", "https://fcm.googleapis.com:8443/x", "nada"])
    assert.throws(() => validarInscricao({ endpoint, keys }), /inscrição válida/);
  assert.throws(() => validarInscricao({ endpoint: "https://fcm.googleapis.com/x", keys: { ...keys, auth: "" } }));
});

test("rota dos lembretes: só a senha do dia passa", () => {
  process.env.SESSAO_SECRET = "s".repeat(40);
  assert.equal(autorizado(autorizacaoLembretes()), true);
  assert.equal(autorizado(autorizacaoLembretes("2020-01-01")), false);
  assert.equal(autorizado(null), false);
});

test("lembretes: manda uma vez por dia, só a quem ligou, e esquece aparelho que sumiu ou conta bloqueada", async () => {
  const [ana, bia] = [await criarVoluntario("Ana"), await criarVoluntario("Bia")];
  await criarUsuario({ nome: "Ana Souza", papel: "voluntario", senha: "senha-de-teste", voluntarioId: ana.id });
  const s = await criarSemana({ titulo: "E", referencia: "", versiculo: "", inicio: "2026-12-13" }, "x");
  const vaga = (id: string, pessoaId: string) => ({ id, rotulo: "🖥️", pessoaId, travada: true });
  const r = (await lerSemana(s.id))!;
  await salvarSemana({ ...r.dados, status: "publicada", cultos: [{ id: "c", titulo: "Culto", turno: "19h", dia: 0, disponiveis: [], vagas: [vaga("v1", ana.id), vaga("v2", bia.id)] }] }, r.etag);
  await inscreverAparelho("ana.souza", ana.id, { endpoint: "https://fcm.googleapis.com/fcm/send/ana", keys });

  const enviados: string[] = [];
  const enviar = async (_: unknown, m: { titulo: string }) => (enviados.push(m.titulo), "ok" as const);
  assert.deepEqual(await enviarLembretes("2026-12-12", enviar), { lembretes: 1, enviados: 1 }); // Bia não ligou
  assert.deepEqual(await enviarLembretes("2026-12-12", enviar), { lembretes: 1, enviados: 0 }); // já lembrada hoje
  assert.deepEqual(enviados, ["Você serve amanhã"]);

  await atualizarUsuario("ana.souza", { ativo: false });
  assert.equal(await notificar(ana.id, { titulo: "x", texto: "" }, enviar), 0);
  await atualizarUsuario("ana.souza", { ativo: true });
  assert.equal(await notificar(ana.id, { titulo: "x", texto: "" }, enviar), 0); // a inscrição foi apagada

  await inscreverAparelho("ana.souza", ana.id, { endpoint: "https://fcm.googleapis.com/fcm/send/ana", keys });
  await notificar(ana.id, { titulo: "x", texto: "" }, async () => "sumiu");
  assert.equal(await notificar(ana.id, { titulo: "x", texto: "" }, enviar), 0);
});

test("treinamento e função que já sabe nunca se sobrepõem; remover a função limpa os dois", async () => {
  const v = await criarVoluntario("Caio");
  const f = await criarFuncao("🎧", "Som");
  assert.deepEqual((await atualizarVoluntario(v.id, { emTreinamento: [f.id] })).emTreinamento, [f.id]);
  const pronto = await atualizarVoluntario(v.id, { habilidades: [f.id] });
  assert.deepEqual([pronto.habilidades, pronto.emTreinamento], [[f.id], []]);
  await atualizarVoluntario(v.id, { emTreinamento: [f.id] });
  await removerFuncao(f.id);
  assert.deepEqual((await listarVoluntarios()).find((x) => x.id === v.id)?.emTreinamento, []);
});
