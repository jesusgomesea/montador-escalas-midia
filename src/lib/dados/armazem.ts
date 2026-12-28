// Camada fina sobre o Netlify Blobs: cada registro é um JSON guardado com uma chave
// ("usuarios/claudio.silva", "semanas/abc123"...). Toda alteração usa gravação condicional
// pelo ETag, então duas pessoas salvando ao mesmo tempo não apagam o trabalho uma da outra.
//
// Onde os dados ficam:
// - No Netlify (produção): o próprio Netlify configura o acesso, nada a fazer.
// - No computador: `npm run dev` sobe um servidor local do Blobs e define BLOBS_LOCAL_URL.
// - Scripts contra a produção: NETLIFY_SITE_ID + NETLIFY_AUTH_TOKEN.
import { getStore, type Store } from "@netlify/blobs";

// No Netlify o Blobs é do site inteiro, inclusive das prévias de outras branches. Defina
// BLOBS_LOJA (ex.: "portal-previa") no contexto "Deploy Previews" para elas não tocarem nos dados reais.
const NOME = process.env.BLOBS_LOJA || "portal";
let substituto: Store | null = null;

/** Só para testes: aponta a camada para outro armazém. */
export function usarArmazem(store: Store | null) {
  substituto = store;
}

/**
 * fetch entregue ao SDK do Blobs: sem cache do Next e com a resposta já lida por inteiro.
 * Motivo: o Next troca o fetch global, e nele o `body.cancel()` que o SDK usa ao receber
 * 404 (chave inexistente) trava ~30 s e ainda dispara novas tentativas. Com o corpo já em
 * memória, o cancel é imediato. (Os blobs do portal são JSONs pequenos e os arquivos dos POPs, de até 4 MB.)
 */
const SEM_CORPO = new Set([101, 204, 205, 304]);
const fetchBlobs: typeof fetch = async (url, init) => {
  const r = await fetch(url, { ...init, cache: "no-store" });
  const corpo = SEM_CORPO.has(r.status) ? null : await r.arrayBuffer();
  return new Response(corpo, { status: r.status, statusText: r.statusText, headers: r.headers });
};

export function armazem(): Store {
  if (substituto) return substituto;
  const base = { name: NOME, consistency: "strong" as const, fetch: fetchBlobs };
  const local = process.env.BLOBS_LOCAL_URL;
  if (local) return getStore({ ...base, apiURL: local, siteID: "local", token: "local" });
  const siteID = process.env.NETLIFY_SITE_ID;
  const token = process.env.NETLIFY_AUTH_TOKEN;
  if (siteID && token) return getStore({ ...base, siteID, token });
  return getStore(base);
}

/** Alguém salvou o mesmo registro antes de você. */
export class Conflito extends Error {
  constructor(chave: string) {
    super(`"${chave}" foi alterado por outra pessoa. Recarregue e tente de novo.`);
    this.name = "Conflito";
  }
}

export type Registro<T> = { dados: T; etag: string };

export async function ler<T>(chave: string): Promise<Registro<T> | null> {
  const r = await armazem().getWithMetadata(chave, { type: "json" });
  if (!r) return null;
  return { dados: r.data as T, etag: r.etag ?? "" };
}

/** Cria só se a chave ainda não existir. Devolve false se já existia. */
export async function criar<T>(chave: string, dados: T): Promise<boolean> {
  const r = await armazem().setJSON(chave, dados, { onlyIfNew: true });
  return r.modified;
}

/** Salva por cima, mas só se ninguém mudou desde a leitura (etag). */
export async function salvar<T>(chave: string, dados: T, etag: string): Promise<string> {
  const r = await armazem().setJSON(chave, dados, { onlyIfMatch: etag });
  if (!r.modified) throw new Conflito(chave);
  return r.etag ?? "";
}

/** Grava sem conferir concorrência (para dados que não importam disputar, como contadores de tentativa). */
export async function gravar<T>(chave: string, dados: T): Promise<void> {
  await armazem().setJSON(chave, dados);
}

/**
 * Lê, aplica a alteração e salva. Se outra pessoa salvou no meio, lê de novo e reaplica
 * (até 3 vezes). Use quando a alteração pode ser refeita sobre a versão mais nova.
 */
export async function alterar<T>(chave: string, fn: (atual: T) => T, tentativas = 3): Promise<T> {
  for (let i = 0; i < tentativas; i++) {
    const atual = await ler<T>(chave);
    if (!atual) throw new Error(`"${chave}" não existe`);
    const novo = fn(structuredClone(atual.dados));
    try {
      await salvar(chave, novo, atual.etag);
      return novo;
    } catch (e) {
      if (!(e instanceof Conflito) || i === tentativas - 1) throw e;
    }
  }
  throw new Conflito(chave);
}

export async function apagar(chave: string): Promise<void> {
  await armazem().delete(chave);
}

/** Arquivos (PDF, PowerPoint) guardados como vieram. */
export async function gravarArquivo(chave: string, conteudo: ArrayBuffer): Promise<void> {
  await armazem().set(chave, conteudo);
}

export async function lerArquivo(chave: string): Promise<ArrayBuffer | null> {
  return armazem().get(chave, { type: "arrayBuffer" });
}

/** Todas as chaves com o prefixo (ex.: "voluntarios/"). */
export async function chaves(prefixo: string): Promise<string[]> {
  // O servidor local do Blobs no Windows não filtra prefixos com "/": lá filtramos aqui mesmo.
  const local = !substituto && !!process.env.BLOBS_LOCAL_URL;
  const { blobs } = await armazem().list(local ? {} : { prefix: prefixo });
  return blobs.map((b) => b.key).filter((k) => k.startsWith(prefixo));
}

/** Lê todos os registros com o prefixo. Para o tamanho do portal (dezenas de itens) é suficiente. */
export async function listar<T>(prefixo: string): Promise<T[]> {
  const ks = await chaves(prefixo);
  const lidos = await Promise.all(ks.map((k) => ler<T>(k)));
  return lidos.filter((r): r is Registro<T> => r !== null).map((r) => r.dados);
}

/** Id curto e aleatório para registros novos. */
export const novoId = () => crypto.randomUUID().replace(/-/g, "").slice(0, 16);
