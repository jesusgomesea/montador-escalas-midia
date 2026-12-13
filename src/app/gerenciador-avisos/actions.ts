"use server";
// Ações do Gerenciador de avisos (Líder e Admin: quem pode montar escala).
import { redirect } from "next/navigation";
import { exigirPermissao } from "@/lib/auth/servidor.ts";
import { criarSemana, lerSemana, listarSemanas, salvarSemana } from "@/lib/dados/escala.ts";
import { aplicarAvisos, apagarQuadro, salvarQuadro, type QuadroAvisos } from "@/lib/dados/quadros-avisos.ts";
import { ehData, somarDias } from "@/lib/escala/datas.ts";

export async function salvarAvisos(entrada: { id?: string; base: string; itens: unknown }): Promise<{ ok: true; quadro: QuadroAvisos } | { ok: false; erro: string }> {
  try {
    const u = await exigirPermissao("escala", "editar");
    return { ok: true, quadro: await salvarQuadro(entrada, u.usuario) };
  } catch (e) {
    return { ok: false, erro: (e as Error).message };
  }
}

export async function apagarAvisos(id: string): Promise<{ ok: boolean; erro?: string }> {
  try {
    await exigirPermissao("escala", "editar");
    await apagarQuadro(id);
    return { ok: true };
  } catch (e) {
    return { ok: false, erro: (e as Error).message };
  }
}

/**
 * Leva os avisos para a escala da semana que começa em `inicio`: se a semana já existe, cria nela
 * os cultos que faltam; senão cria a semana (rascunho) já com esses cultos. Abre a escala.
 */
export async function montarEscalaDosAvisos(inicio: string): Promise<{ ok: false; erro: string } | void> {
  let id: string;
  try {
    const u = await exigirPermissao("escala", "editar");
    if (!ehData(inicio)) throw new Error("Semana inválida.");
    const existente = (await listarSemanas()).find(
      (s) => s.tipo !== "evento" && s.status !== "fechada" && s.inicio && s.inicio <= inicio && inicio <= somarDias(s.inicio, 6),
    );
    id = existente?.id ?? (await criarSemana({ titulo: "ESCALA DA SEMANA", referencia: "", versiculo: "", inicio }, u.usuario)).id;
    const r = await lerSemana(id);
    if (!r) throw new Error("Semana não encontrada.");
    if (r.dados.status === "rascunho") {
      const { semana, criados } = await aplicarAvisos(r.dados);
      if (criados) await salvarSemana(semana, r.etag);
    }
  } catch (e) {
    return { ok: false, erro: (e as Error).message };
  }
  redirect(`/semanas/${id}`);
}
