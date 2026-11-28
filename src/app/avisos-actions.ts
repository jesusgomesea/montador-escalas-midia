"use server";
import { exigirPermissao } from "@/lib/auth/servidor.ts";
import { marcarLido } from "@/lib/dados/avisos.ts";

/** O líder marca avisos como vistos (cada pessoa tem o seu "visto"). */
export async function marcarAvisosLidos(ids: string[]): Promise<{ ok: boolean }> {
  const u = await exigirPermissao("escala", "trocar");
  await marcarLido(ids.slice(0, 100), u.usuario);
  return { ok: true };
}
