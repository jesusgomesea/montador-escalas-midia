"use server";
// Ações do próprio voluntário. Ele só mexe em si mesmo: o id vem da sessão, nunca da tela.
import { exigirPermissao } from "@/lib/auth/servidor.ts";
import { Conflito, novoId } from "@/lib/dados/armazem.ts";
import { criarPedido, lerSemana, listarPedidos, listarVoluntarios, resolverPedido, salvarSemana } from "@/lib/dados/escala.ts";
import { aplicarOperacao } from "@/lib/escala/operacoes.ts";

type Resposta = { ok: true } | { ok: false; erro: string };
const erro = (e: unknown): Resposta => ({ ok: false, erro: e instanceof Error ? e.message : "Algo deu errado. Tente de novo." });

async function meuVoluntario(acao: "disponibilidade" | "troca") {
  const u = await exigirPermissao("pessoal", acao);
  if (!u.voluntarioId) throw new Error("Sua conta não está ligada a um voluntário. Fale com o Admin.");
  const v = (await listarVoluntarios()).find((x) => x.id === u.voluntarioId);
  if (!v) throw new Error("Seu cadastro de voluntário não foi encontrado. Fale com o Admin.");
  if (!v.ativo) throw new Error("Seu cadastro de voluntário está inativo. Fale com um líder.");
  return { u, v };
}

/** "Posso servir neste culto": só em escalas ainda em montagem (rascunho). */
export async function marcarDisponivel(semanaId: string, cultoId: string, marcado: boolean): Promise<Resposta> {
  try {
    const { v } = await meuVoluntario("disponibilidade");
    // Outra pessoa pode estar salvando ao mesmo tempo: relê e tenta de novo.
    for (let tentativa = 0; ; tentativa++) {
      const r = await lerSemana(semanaId);
      if (!r) throw new Error("Escala não encontrada.");
      if (r.dados.status !== "rascunho") throw new Error("Esta escala já foi publicada. Para mudar, peça troca ao líder.");
      const { semana } = aplicarOperacao(r.dados, { tipo: "disponivel", cultoId, pessoaId: v.id, marcado }, { pessoas: [], hist: {}, novoId });
      try {
        await salvarSemana(semana, r.etag);
        return { ok: true };
      } catch (e) {
        if (!(e instanceof Conflito) || tentativa >= 4) throw e;
      }
    }
  } catch (e) {
    return erro(e);
  }
}

/** "Não posso": abre um pedido de troca para o líder atender. */
export async function pedirTroca(semanaId: string, cultoId: string, vagaId: string, motivo: string): Promise<Resposta> {
  try {
    const { u, v } = await meuVoluntario("troca");
    const r = await lerSemana(semanaId);
    if (!r || r.dados.status !== "publicada") throw new Error("Esta escala não está publicada.");
    const vaga = r.dados.cultos.find((c) => c.id === cultoId)?.vagas.find((x) => x.id === vagaId);
    if (!vaga || vaga.pessoaId !== v.id) throw new Error("Você não está mais nesta vaga. Atualize a página.");
    await criarPedido({ semanaId, cultoId, vagaId, voluntarioId: v.id, motivo, criadoPor: u.usuario });
    return { ok: true };
  } catch (e) {
    return erro(e);
  }
}

export async function cancelarPedido(semanaId: string, pedidoId: string): Promise<Resposta> {
  try {
    const { u, v } = await meuVoluntario("troca");
    const p = (await listarPedidos(semanaId)).find((x) => x.id === pedidoId);
    if (!p || p.voluntarioId !== v.id) throw new Error("Pedido não encontrado.");
    await resolverPedido(semanaId, pedidoId, { status: "cancelado", resolvidoPor: u.usuario });
    return { ok: true };
  } catch (e) {
    return erro(e);
  }
}
