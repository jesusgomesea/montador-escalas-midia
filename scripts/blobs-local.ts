// Servidor local do Netlify Blobs para desenvolvimento: os dados ficam na pasta .blobs-local/
// (fora do Git). Em produção, o Netlify fornece o Blobs de verdade.
import path from "node:path";
import { BlobsServer } from "@netlify/blobs/server";

export const PORTA_BLOBS = 8971;
export const TOKEN_LOCAL = "local"; // o mesmo que src/lib/dados/armazem.ts envia

export async function iniciarBlobsLocal(opcoes: { porta?: number; pasta?: string } = {}) {
  const server = new BlobsServer({
    directory: path.resolve(opcoes.pasta ?? ".blobs-local"),
    port: opcoes.porta ?? PORTA_BLOBS,
    token: TOKEN_LOCAL,
  });
  const { port } = await server.start();
  return { url: `http://localhost:${port}`, parar: () => server.stop() };
}

/** Usa o servidor que já estiver rodando (npm run dev) ou sobe um só para este script. */
export async function conectarBlobsLocal() {
  const url = `http://localhost:${PORTA_BLOBS}`;
  try {
    await fetch(url, { signal: AbortSignal.timeout(500) });
    return { url, parar: async () => {} };
  } catch {
    return iniciarBlobsLocal();
  }
}
