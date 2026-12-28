// Lembretes automáticos por notificação (Web Push), sem serviço pago.
//   config/push                      par de chaves VAPID, criado sozinho no primeiro uso
//   push/<voluntarioId>/<aparelho>   um aparelho que aceitou receber
//   lembretes/<dia>/<voluntarioId>   "já lembrei hoje" (evita repetir se a tarefa rodar duas vezes)
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { generateVAPIDKeys, sendNotification } from "web-push";
import { apagar, chaves, criar, gravar, ler, listar } from "./armazem.ts";
import { confirmacoesValidas, lerSemana, listarPedidos, listarSemanas, listarVoluntarios } from "./escala.ts";
import { buscarUsuario } from "./usuarios.ts";
import { aindaValem } from "../escala/minha.ts";
import { lembretesDoDia } from "../escala/pendencias.ts";

type ChavesPush = { publica: string; privada: string };
export type Inscricao = { endpoint: string; keys: { p256dh: string; auth: string } };
type Aparelho = { usuario: string; voluntarioId: string; inscricao: Inscricao; criadoEm: string };
export type Mensagem = { titulo: string; texto: string };
type Resultado = "ok" | "sumiu" | "falhou";
type Enviar = (i: Inscricao, m: Mensagem) => Promise<Resultado>;

async function chavesPush(): Promise<ChavesPush> {
  const atual = await ler<ChavesPush>("config/push");
  if (atual) return atual.dados;
  const k = generateVAPIDKeys();
  await criar<ChavesPush>("config/push", { publica: k.publicKey, privada: k.privateKey });
  return (await ler<ChavesPush>("config/push"))!.dados; // se outro pedido criou antes, vale a dele
}
export const chavePublicaPush = async () => (await chavesPush()).publica;

// O servidor vai chamar este endereço: só aceita os serviços de notificação dos navegadores.
const SERVICOS = [/^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.push\.apple\.com$/, /\.notify\.windows\.com$/];

export function validarInscricao(bruto: unknown): Inscricao {
  const i = bruto as Partial<Inscricao> | null;
  let url: URL | null = null;
  try {
    url = new URL(String(i?.endpoint));
  } catch {}
  const chave = (x: unknown): x is string => typeof x === "string" && /^[\w-]{16,200}={0,2}$/.test(x);
  if (!url || url.protocol !== "https:" || url.port || url.href.length > 1000 || !SERVICOS.some((s) => s.test(url.hostname)) || !chave(i?.keys?.p256dh) || !chave(i?.keys?.auth))
    throw new Error("Este navegador não enviou uma inscrição válida.");
  return { endpoint: url.href, keys: { p256dh: i.keys.p256dh, auth: i.keys.auth } };
}

const chaveAparelho = (voluntarioId: string, endpoint: string) => `push/${voluntarioId}/${createHash("sha256").update(endpoint).digest("hex").slice(0, 24)}`;

export async function inscreverAparelho(usuario: string, voluntarioId: string, bruto: unknown): Promise<void> {
  const inscricao = validarInscricao(bruto);
  // O aparelho é de quem entrou por último: sai de outras contas que o usavam.
  const fim = chaveAparelho("", inscricao.endpoint).slice("push/".length);
  for (const k of await chaves("push/")) if (k.endsWith(fim)) await apagar(k);
  await gravar<Aparelho>(chaveAparelho(voluntarioId, inscricao.endpoint), { usuario, voluntarioId, inscricao, criadoEm: new Date().toISOString() });
}
export const desinscreverAparelho = (voluntarioId: string, endpoint: string) => apagar(chaveAparelho(voluntarioId, endpoint));

const enviarPush: Enviar = async (inscricao, m) => {
  const k = await chavesPush();
  try {
    await sendNotification(inscricao, JSON.stringify(m), {
      vapidDetails: { subject: process.env.URL?.startsWith("https://") ? process.env.URL : "https://localhost", publicKey: k.publica, privateKey: k.privada },
      TTL: 12 * 60 * 60,
      timeout: 8000,
    });
    return "ok";
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode;
    if (status === 404 || status === 410) return "sumiu"; // a pessoa desligou ou desinstalou
    console.error("Notificação não enviada:", status ?? (e as Error).message);
    return "falhou";
  }
};

/** Manda para todos os aparelhos da pessoa (só de contas ativas e ainda ligadas a ela). Devolve quantos receberam. */
export async function notificar(voluntarioId: string, m: Mensagem, enviar: Enviar = enviarPush): Promise<number> {
  const aparelhos = await listar<Aparelho>(`push/${voluntarioId}/`);
  const r = await Promise.all(
    aparelhos.map(async (a) => {
      const u = await buscarUsuario(a.usuario);
      const vale = !!u?.ativo && u.voluntarioId === voluntarioId;
      const res = vale ? await enviar(a.inscricao, m) : "sumiu";
      if (res === "sumiu") await desinscreverAparelho(voluntarioId, a.inscricao.endpoint);
      return res;
    }),
  );
  return r.filter((x) => x === "ok").length;
}

/** Tarefa do dia: monta os lembretes e manda uma vez para cada pessoa que ligou as notificações. */
export async function enviarLembretes(dia: string, enviar: Enviar = enviarPush): Promise<{ lembretes: number; enviados: number }> {
  for (const k of await chaves("lembretes/")) if (!k.startsWith(`lembretes/${dia}/`)) await apagar(k);
  const [resumos, voluntarios, pedidos, comPush] = await Promise.all([listarSemanas(), listarVoluntarios(), listarPedidos(), chaves("push/")]);
  const abertas = aindaValem(resumos, dia).filter((s) => s.status === "publicada");
  const semanas = (await Promise.all(abertas.map((s) => lerSemana(s.id)))).flatMap((r) => (r ? [r.dados] : []));
  const comPedido = new Set(pedidos.filter((p) => p.status === "pendente").map((p) => `${p.semanaId}:${p.vagaId}`));
  const ativos = new Set(voluntarios.filter((v) => v.ativo).map((v) => v.id));
  const lembretes = lembretesDoDia(semanas, await confirmacoesValidas(semanas), dia, comPedido).filter(
    (l) => ativos.has(l.pessoaId) && comPush.some((k) => k.startsWith(`push/${l.pessoaId}/`)),
  );
  const r = await Promise.all(
    lembretes.map(async (l) => ((await criar(`lembretes/${dia}/${l.pessoaId}`, { em: new Date().toISOString() })) ? notificar(l.pessoaId, l, enviar) : 0)),
  );
  return { lembretes: lembretes.length, enviados: r.reduce((a, b) => a + b, 0) };
}

/** Senha do dia entre a tarefa agendada e a rota /api/lembretes (a mesma conta está em netlify/functions/lembretes.mjs). */
export function autorizacaoLembretes(diaUtc = new Date().toISOString().slice(0, 10)): string {
  const s = process.env.SESSAO_SECRET;
  if (!s || s.length < 32) throw new Error("Defina SESSAO_SECRET (32+ caracteres)");
  return `Bearer ${createHmac("sha256", s).update(`lembretes:${diaUtc}`).digest("base64url")}`;
}
export function autorizado(cabecalho: string | null): boolean {
  const a = Buffer.from(cabecalho ?? "");
  const b = Buffer.from(autorizacaoLembretes());
  return a.length === b.length && timingSafeEqual(a, b);
}
