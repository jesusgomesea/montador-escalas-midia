"use server";
// Ações do próprio voluntário. Ele só mexe em si mesmo: o id vem da sessão, nunca da tela.
import { exigirPermissao } from "@/lib/auth/servidor.ts";
import { Conflito } from "@/lib/dados/armazem.ts";
import {
  contextoEscala,
  atualizarVoluntario,
  confirmarVaga,
  criarPedido,
  desfazerConfirmacao,
  limparIndisponibilidade,
  lerHistorico,
  lerSemana,
  listarPedidos,
  listarVoluntarios,
  registrarTrocas,
  resolverPedido,
  salvarSemana,
} from "@/lib/dados/escala.ts";
import { criarAviso } from "@/lib/dados/avisos.ts";
import { chavePublicaPush, desinscreverAparelho, inscreverAparelho, notificar } from "@/lib/dados/notificacoes.ts";
import { dataNaSemana, hoje, rotuloCurto } from "@/lib/escala/datas.ts";
import { aplicarOperacao, DIAS, trocaAutomatica } from "@/lib/escala/operacoes.ts";

type Resposta = { ok: true } | { ok: false; erro: string };
const erro = (e: unknown): { ok: false; erro: string } => ({ ok: false, erro: e instanceof Error ? e.message : "Algo deu errado. Tente de novo." });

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
      const { semana } = aplicarOperacao(r.dados, { tipo: "disponivel", cultoId, pessoaId: v.id, marcado }, { ...contextoEscala([v], {}), pessoas: [] });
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

/**
 * "Não vou poder": se alguém marcado como disponível naquele culto pode assumir a função,
 * a troca é feita na hora e os líderes recebem um aviso. Se não houver ninguém, vira um
 * pedido para o líder resolver (e o aviso diz isso).
 */
export async function pedirTroca(
  semanaId: string,
  cultoId: string,
  vagaId: string,
  motivo: string,
): Promise<{ ok: true; substituto: string | null } | { ok: false; erro: string }> {
  try {
    const { u, v } = await meuVoluntario("troca");
    const [voluntarios, hist] = await Promise.all([listarVoluntarios(), lerHistorico()]);
    const nome = (id: string | null) => voluntarios.find((x) => x.id === id)?.nome ?? "alguém";

    for (let tentativa = 0; ; tentativa++) {
      const r = await lerSemana(semanaId);
      if (!r || r.dados.status !== "publicada") throw new Error("Esta escala não está publicada.");
      const culto = r.dados.cultos.find((c) => c.id === cultoId);
      const vaga = culto?.vagas.find((x) => x.id === vagaId);
      if (!culto || !vaga || vaga.pessoaId !== v.id) throw new Error("Você não está mais nesta vaga. Atualize a página.");

      const data = culto.data ?? dataNaSemana(r.dados.inicio, culto.dia);
      const onde = [`${vaga.rotulo} ${culto.titulo}`, data ? rotuloCurto(data) : DIAS[culto.dia], culto.turno].filter(Boolean).join(" · ");
      const porque = motivo.trim() ? ` Motivo: “${motivo.trim().slice(0, 300)}”.` : "";
      const pedido = { semanaId, cultoId, vagaId, voluntarioId: v.id, motivo, criadoPor: u.usuario };

      const auto = trocaAutomatica(r.dados, { cultoId, vagaId, pessoaId: v.id }, contextoEscala(voluntarios, hist));
      if (!auto) {
        await criarPedido(pedido);
        await criarAviso({
          tipo: "pedido-troca",
          semanaId,
          titulo: `⚠ ${v.nome} não pode e ninguém marcado pode substituir`,
          texto: `${onde}.${porque} Abra a escala para escolher alguém.`,
        });
        return { ok: true, substituto: null };
      }
      try {
        await salvarSemana(auto.semana, r.etag);
      } catch (e) {
        if (e instanceof Conflito && tentativa < 4) continue; // alguém salvou junto: tenta de novo
        throw e;
      }
      const entrou = auto.troca.entrou!;
      await registrarTrocas(semanaId, [auto.troca], `${u.usuario} (automática)`);
      await criarPedido(pedido, { resolvidoPor: "automático", substitutoId: entrou });
      await criarAviso({
        tipo: "troca-automatica",
        semanaId,
        titulo: `🔁 Troca automática: ${v.nome} → ${nome(entrou)}`,
        texto: `${onde}.${porque} Lembre de avisar no grupo (texto e imagem já estão atualizados).`,
      });
      return { ok: true, substituto: nome(entrou) };
    }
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

/** Datas em que o voluntário não pode servir (substitui a lista inteira). O sorteio passa a respeitar. */
export async function salvarIndisponibilidade(lista: { data: string; motivo: string }[]): Promise<Resposta> {
  try {
    const { v } = await meuVoluntario("disponibilidade");
    await atualizarVoluntario(v.id, { indisponivel: limparIndisponibilidade(lista, hoje()) });
    return { ok: true };
  } catch (e) {
    return erro(e);
  }
}

/** "Confirmo que vi": o voluntário avisa os líderes que viu a vaga dele numa escala publicada. */
export async function confirmarMinhaVaga(semanaId: string, vagaId: string, confirmar: boolean): Promise<Resposta> {
  try {
    const u = await exigirPermissao("pessoal", "ver");
    if (!u.voluntarioId) throw new Error("Sua conta não está ligada a um voluntário. Fale com o Admin.");
    const r = await lerSemana(semanaId);
    if (!r || r.dados.status !== "publicada") throw new Error("Esta escala não está publicada.");
    const naVaga = r.dados.cultos.some((c) => c.vagas.some((x) => x.id === vagaId && x.pessoaId === u.voluntarioId));
    if (!naVaga) throw new Error("Você não está mais nesta vaga. Atualize a página.");
    if (confirmar) await confirmarVaga(semanaId, vagaId, u.voluntarioId);
    else await desfazerConfirmacao(semanaId, vagaId);
    return { ok: true };
  } catch (e) {
    return erro(e);
  }
}

// ───────────── Lembretes neste aparelho ─────────────

async function minhaConta() {
  const u = await exigirPermissao("pessoal", "ver");
  if (!u.voluntarioId) throw new Error("Sua conta não está ligada a um voluntário. Fale com o Admin.");
  return { usuario: u.usuario, voluntarioId: u.voluntarioId };
}

export async function chaveLembretes(): Promise<string> {
  await minhaConta();
  return chavePublicaPush();
}

export async function ligarLembretes(inscricao: unknown): Promise<Resposta> {
  try {
    const { usuario, voluntarioId } = await minhaConta();
    await inscreverAparelho(usuario, voluntarioId, inscricao);
    return { ok: true };
  } catch (e) {
    return erro(e);
  }
}

export async function desligarLembretes(endpoint: string): Promise<Resposta> {
  try {
    await desinscreverAparelho((await minhaConta()).voluntarioId, String(endpoint));
    return { ok: true };
  } catch (e) {
    return erro(e);
  }
}

export async function testarLembrete(): Promise<Resposta> {
  try {
    const n = await notificar((await minhaConta()).voluntarioId, { titulo: "Lembretes ligados", texto: "É assim que o portal vai avisar quando você servir." });
    if (!n) throw new Error("A notificação não saiu. Desligue e ligue os lembretes de novo.");
    return { ok: true };
  } catch (e) {
    return erro(e);
  }
}
