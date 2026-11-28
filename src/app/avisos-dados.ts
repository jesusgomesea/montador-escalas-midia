import { cache } from "react";
import { pode } from "@/lib/auth/permissoes.ts";
import type { Sessao } from "@/lib/auth/servidor.ts";
import { chaves } from "@/lib/dados/armazem.ts";
import { listarAvisos, type Aviso } from "@/lib/dados/avisos.ts";

/** Avisos que esta pessoa ainda não viu (só para quem faz trocas), de escalas que ainda existem. */
export const avisosNaoLidos = cache(async (u: Sessao): Promise<Aviso[]> => {
  if (!pode(u, "escala", "trocar")) return [];
  const [avisos, semanas] = await Promise.all([listarAvisos(), chaves("semanas/")]);
  const existe = new Set(semanas.map((k) => k.slice("semanas/".length)));
  return avisos.filter((a) => !a.lidoPor.includes(u.usuario) && existe.has(a.semanaId));
});
