"use server";
// Ações da escala. Cada uma confere sessão e permissão no servidor (não confia na tela).
import { redirect } from "next/navigation";
import { exigirPermissao } from "@/lib/auth/servidor.ts";
import { Conflito } from "@/lib/dados/armazem.ts";
import {
  apagarSemana,
  comoPessoas,
  contextoEscala,
  criarSemana,
  criarVoluntario,
  duplicarSemana,
  fecharSemanaEAtualizarHistorico,
  lerHistorico,
  lerSemana,
  listarFuncoes,
  listarPedidos,
  listarTrocas,
  listarVoluntarios,
  type PedidoTroca,
  registrarTrocas,
  type RegistroTroca,
  resolverPedido,
  salvarComoModelo,
  salvarSemana,
  type Voluntario,
} from "@/lib/dados/escala.ts";
import { aplicarOperacao, ErroEscala, permissaoDe, type Operacao, type SemanaDoc } from "@/lib/escala/operacoes.ts";
import { aplicarAvisos } from "@/lib/dados/quadros-avisos.ts";

export type Resultado =
  // trocas: lista atualizada, quando houve troca; semSubstituto: vagas que a troca deixou vazias
  | { ok: true; semana: SemanaDoc; etag: string; trocas?: RegistroTroca[]; semSubstituto?: number }
  | { ok: false; erro: string; conflito?: boolean };

function falha(e: unknown): Resultado {
  if (e instanceof Conflito)
    return { ok: false, conflito: true, erro: "Outra pessoa alterou esta semana agora há pouco. Recarregue a página para ver a versão mais nova." };
  if (e instanceof ErroEscala || e instanceof Error) return { ok: false, erro: e.message };
  return { ok: false, erro: "Algo deu errado. Tente de novo." };
}

async function carregar(id: string, etag: string) {
  const r = await lerSemana(id);
  if (!r) throw new Error("Semana não encontrada");
  if (r.etag !== etag) throw new Conflito(`semanas/${id}`);
  return r;
}

/** Aplica uma operação (sortear, travar, marcar disponível...) e salva. */
export async function operar(id: string, etag: string, op: Operacao): Promise<Resultado> {
  try {
    const u = await exigirPermissao("escala", permissaoDe[op.tipo]);
    const r = await carregar(id, etag);
    const [voluntarios, hist, funcoes] = await Promise.all([listarVoluntarios(), lerHistorico(), listarFuncoes()]);
    const { semana, trocas } = aplicarOperacao(r.dados, op, contextoEscala(voluntarios, hist, funcoes));
    const novoEtag = await salvarSemana(semana, r.etag);
    if (!trocas.length) return { ok: true, semana, etag: novoEtag };
    await registrarTrocas(id, trocas, u.usuario);
    const semSubstituto = trocas.filter((t) => t.saiu && !t.entrou).length;
    return { ok: true, semana, etag: novoEtag, trocas: await listarTrocas(id), ...(semSubstituto ? { semSubstituto } : {}) };
  } catch (e) {
    return falha(e);
  }
}

/** Cria os cultos sugeridos pelos avisos (as programações escolhidas), com vagas. */
export async function adicionarDosAvisos(id: string, etag: string, ids: string[]): Promise<Resultado> {
  try {
    await exigirPermissao("escala", "editar");
    const r = await carregar(id, etag);
    if (r.dados.status === "fechada") throw new Error("Semana fechada.");
    const { semana, criados } = await aplicarAvisos(r.dados, ids);
    if (!criados) return { ok: true, semana: r.dados, etag: r.etag };
    return { ok: true, semana, etag: await salvarSemana(semana, r.etag) };
  } catch (e) {
    return falha(e);
  }
}

/**
 * Atende um pedido de troca do voluntário. Aceitar: tira a pessoa da vaga (e dos disponíveis
 * daquele culto) e sorteia um substituto. Se o líder já trocou a vaga à mão, só conclui o pedido.
 */
export async function atenderPedido(id: string, etag: string, pedidoId: string, aceitar: boolean): Promise<Resultado & { pedidos?: PedidoTroca[] }> {
  try {
    const u = await exigirPermissao("escala", "trocar");
    const pedido = (await listarPedidos(id)).find((p) => p.id === pedidoId);
    if (!pedido || pedido.status !== "pendente") throw new Error("Este pedido já foi resolvido. Recarregue a página.");
    const r = await carregar(id, etag);

    if (!aceitar) {
      await resolverPedido(id, pedidoId, { status: "recusado", resolvidoPor: u.usuario });
      return { ok: true, semana: r.dados, etag: r.etag, pedidos: await listarPedidos(id) };
    }

    const vaga = r.dados.cultos.find((c) => c.id === pedido.cultoId)?.vagas.find((v) => v.id === pedido.vagaId);
    if (!vaga || vaga.pessoaId !== pedido.voluntarioId) {
      await resolverPedido(id, pedidoId, { status: "aceito", resolvidoPor: u.usuario, substitutoId: vaga?.pessoaId ?? null });
      return { ok: true, semana: r.dados, etag: r.etag, pedidos: await listarPedidos(id) };
    }

    const [voluntarios, hist] = await Promise.all([listarVoluntarios(), lerHistorico()]);
    const { semana, trocas } = aplicarOperacao(
      r.dados,
      { tipo: "liberarVaga", cultoId: pedido.cultoId, vagaId: pedido.vagaId, pessoaId: pedido.voluntarioId },
      contextoEscala(voluntarios, hist),
    );
    const novoEtag = await salvarSemana(semana, r.etag);
    await registrarTrocas(id, trocas, u.usuario);
    const entrou = trocas[0]?.entrou ?? null;
    await resolverPedido(id, pedidoId, { status: "aceito", resolvidoPor: u.usuario, substitutoId: entrou });
    return {
      ok: true,
      semana,
      etag: novoEtag,
      trocas: await listarTrocas(id),
      pedidos: await listarPedidos(id),
      ...(entrou ? {} : { semSubstituto: 1 }),
    };
  } catch (e) {
    return falha(e);
  }
}

export async function publicar(id: string, etag: string, publicada: boolean): Promise<Resultado> {
  try {
    await exigirPermissao("escala", "publicar");
    const r = await carregar(id, etag);
    if (r.dados.status === "fechada") throw new Error("Semana fechada.");
    const semana: SemanaDoc = { ...r.dados, status: publicada ? "publicada" : "rascunho" };
    return { ok: true, semana, etag: await salvarSemana(semana, r.etag) };
  } catch (e) {
    return falha(e);
  }
}

export async function fechar(id: string, etag: string): Promise<Resultado> {
  try {
    await exigirPermissao("escala", "fechar");
    const r = await carregar(id, etag);
    if (r.dados.status === "fechada") throw new Error("Esta semana já está fechada.");
    const todos = await listarVoluntarios();
    const novoEtag = await fecharSemanaEAtualizarHistorico(r.dados, r.etag, comoPessoas(todos));
    return { ok: true, semana: { ...r.dados, status: "fechada" }, etag: novoEtag };
  } catch (e) {
    return falha(e);
  }
}

export async function apagar(id: string): Promise<{ ok: false; erro: string } | void> {
  try {
    await exigirPermissao("escala", "apagar");
    await apagarSemana(id);
  } catch (e) {
    return { ok: false, erro: (e as Error).message };
  }
  redirect("/");
}

/** Cria a próxima semana (ou uma cópia do evento) com a mesma estrutura e abre ela. */
export async function duplicar(id: string): Promise<{ ok: false; erro: string } | void> {
  let novoId: string;
  try {
    const u = await exigirPermissao("escala", "editar");
    const r = await lerSemana(id);
    if (!r) throw new Error("Semana não encontrada");
    novoId = (await duplicarSemana(r.dados, u.usuario)).id;
  } catch (e) {
    return { ok: false, erro: (e as Error).message };
  }
  redirect(`/semanas/${novoId}`);
}

export async function salvarModelo(id: string, nome: string): Promise<{ ok: boolean; erro?: string }> {
  try {
    await exigirPermissao("modelo", "criar");
    const r = await lerSemana(id);
    if (!r) throw new Error("Semana não encontrada");
    await salvarComoModelo(nome, r.dados);
    return { ok: true };
  } catch (e) {
    return { ok: false, erro: (e as Error).message };
  }
}

export async function adicionarVoluntario(nome: string): Promise<{ ok: true; voluntario: Voluntario } | { ok: false; erro: string }> {
  try {
    await exigirPermissao("voluntario", "criar");
    return { ok: true, voluntario: await criarVoluntario(nome) };
  } catch (e) {
    return { ok: false, erro: (e as Error).message };
  }
}

export type EstadoNovaSemana = { erro?: string } | undefined;

export async function novaSemana(_: EstadoNovaSemana, form: FormData): Promise<EstadoNovaSemana> {
  let id: string;
  try {
    const u = await exigirPermissao("escala", "editar");
    const tipo = form.get("tipo") === "evento" ? "evento" : "semana";
    const s = await criarSemana(
      {
        tipo,
        titulo: String(form.get("titulo") ?? ""),
        referencia: String(form.get("referencia") ?? ""),
        versiculo: String(form.get("versiculo") ?? ""),
        inicio: String(form.get("inicio") ?? ""),
        fim: tipo === "evento" ? String(form.get("fim") ?? "") : undefined,
        modeloId: String(form.get("modeloId") ?? "") || undefined,
      },
      u.usuario,
    );
    id = s.id;
    // "Criar os cultos a partir dos avisos": junta as programações anunciadas para a semana.
    if (tipo === "semana" && form.get("usarAvisos") === "on") {
      const r = await lerSemana(s.id);
      const { semana, criados } = r ? await aplicarAvisos(r.dados) : { semana: s, criados: 0 };
      if (r && criados) await salvarSemana(semana, r.etag);
    }
  } catch (e) {
    return { erro: (e as Error).message };
  }
  redirect(`/semanas/${id}`);
}
