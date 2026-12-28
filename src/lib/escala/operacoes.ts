// Tudo o que se pode fazer numa semana, como funções puras: recebem a semana e devolvem
// a semana alterada (+ trocas a registrar). O servidor aplica, salva com o ETag e pronto.
import {
  aprende,
  faz,
  removerPessoa,
  resortearVaga,
  sortear,
  type Culto,
  type Historico,
  type Pessoa,
  type Semana,
  type Troca,
} from "./sorteio.ts";
import type { Acao } from "../auth/permissoes.ts";
import { dataNaSemana, ddmm, diaDaSemana, diferencaDias, ehData } from "./datas.ts";

export type StatusSemana = "rascunho" | "publicada" | "fechada";

export type SemanaDoc = Semana & {
  id: string;
  status: StatusSemana;
  criadaPor: string; // usuário
  criadoEm: string;
  atualizadoEm: string;
  fechadaEm?: string;
};

export const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"] as const;

export type Operacao =
  | { tipo: "editarSemana"; campos: Partial<Pick<Semana, "titulo" | "referencia" | "versiculo" | "evitarMesmoDia" | "inicio" | "fim">> }
  | { tipo: "addCulto"; titulo: string; turno: string; dia: number; data?: string }
  | { tipo: "editarCulto"; cultoId: string; campos: Partial<Pick<Culto, "titulo" | "turno" | "dia" | "data">> }
  | { tipo: "moverCulto"; cultoId: string; direcao: -1 | 1 }
  | { tipo: "removerCulto"; cultoId: string }
  | { tipo: "addVaga"; cultoId: string; funcaoId?: string; rotulo?: string }
  | { tipo: "editarVaga"; cultoId: string; vagaId: string; funcaoId?: string; rotulo?: string }
  | { tipo: "removerVaga"; cultoId: string; vagaId: string }
  | { tipo: "disponivel"; cultoId: string; pessoaId: string; marcado: boolean }
  | { tipo: "disponivelTodos"; cultoId: string; marcado: boolean }
  | { tipo: "marcarHabituais" } // marca, em todos os cultos, quem costuma servir naquele dia da semana
  | { tipo: "definirVaga"; cultoId: string; vagaId: string; pessoaId: string | null }
  | { tipo: "definirAprendiz"; cultoId: string; vagaId: string; pessoaId: string | null } // quem acompanha a vaga em treinamento
  | { tipo: "travar"; cultoId: string; vagaId: string; travada: boolean }
  | { tipo: "sortear" }
  | { tipo: "resortear"; cultoId: string; vagaId: string }
  | { tipo: "naoPode"; pessoaId: string }
  // Pedido de troca de uma vaga só: tira a pessoa dos disponíveis daquele culto e sorteia outra.
  | { tipo: "liberarVaga"; cultoId: string; vagaId: string; pessoaId: string };

/** Qual permissão de "escala" cada operação exige. */
export const permissaoDe: Record<Operacao["tipo"], Acao<"escala">> = {
  editarSemana: "editar",
  addCulto: "editar",
  editarCulto: "editar",
  moverCulto: "editar",
  removerCulto: "editar",
  addVaga: "editar",
  editarVaga: "editar",
  removerVaga: "editar",
  disponivel: "editar",
  disponivelTodos: "editar",
  marcarHabituais: "editar",
  definirVaga: "editar",
  definirAprendiz: "editar",
  travar: "editar",
  sortear: "sortear",
  resortear: "sortear",
  naoPode: "trocar",
  liberarVaga: "trocar",
};

export type Contexto = {
  pessoas: Pessoa[]; // voluntários ativos (quem pode ser sorteado)
  hist: Historico;
  novoId: () => string;
  funcoes?: { id: string; emoji: string }[]; // funções cadastradas (para vagas por função)
  habituais?: Record<string, number[]>; // voluntário → dias da semana em que costuma servir (0 = dom)
  indisponiveis?: Record<string, string[]>; // voluntário → datas (AAAA-MM-DD) em que avisou que não pode
  rand?: () => number;
};

/** Data do culto: a do evento ou a calculada pelo início da semana (undefined se a semana não tem data). */
export const dataDoCulto = (s: Pick<Semana, "inicio">, c: Pick<Culto, "data" | "dia">) => c.data ?? dataNaSemana(s.inicio, c.dia);

/** A pessoa avisou que não pode nesta data? */
export const indisponivelEm = (ctx: Pick<Contexto, "indisponiveis">, pessoaId: string, data: string | undefined) =>
  !!data && !!ctx.indisponiveis?.[pessoaId]?.includes(data);

/** Tira dos disponíveis de cada culto quem avisou que não pode naquela data (antes de sortear). */
function respeitarIndisponiveis(s: Semana, ctx: Contexto) {
  if (!ctx.indisponiveis) return;
  for (const c of s.cultos) {
    const data = dataDoCulto(s, c);
    if (data) c.disponiveis = c.disponiveis.filter((id) => !indisponivelEm(ctx, id, data));
  }
}

/** Rótulo e função de uma vaga: pela função cadastrada (preferido) ou por texto livre. */
function rotuloDaVaga(ctx: Contexto, funcaoId?: string, rotulo?: string): { rotulo: string; funcaoId?: string } {
  if (funcaoId) {
    const f = ctx.funcoes?.find((x) => x.id === funcaoId);
    if (!f) throw new ErroEscala("Função não encontrada. Atualize a página.");
    return { rotulo: f.emoji, funcaoId };
  }
  if (!rotulo?.trim()) throw new ErroEscala("Escolha a função da vaga");
  return { rotulo: rotulo.trim() };
}

export class ErroEscala extends Error {}

export const ehEvento = (s: Semana) => s.tipo === "evento";

/** Valida que a data é um dos dias do evento. */
function diaDoEvento(s: Semana, data: string | undefined): string {
  if (!data || !ehData(data) || !s.inicio || !s.fim || data < s.inicio || data > s.fim)
    throw new ErroEscala("Escolha um dos dias do evento");
  return data;
}

/** Coloca o culto depois do último culto do mesmo dia (ou de dias anteriores): tudo em ordem. */
function inserirPorData(s: Semana, c: Culto) {
  const pos = s.cultos.reduce((p, x, i) => ((x.data ?? "") <= (c.data ?? "") ? i + 1 : p), 0);
  s.cultos.splice(pos, 0, c);
}

/** Troca as datas da semana/evento. No evento, todos os cultos precisam continuar dentro do período. */
function mudarDatas(s: Semana, inicio: string | undefined, fim: string | undefined) {
  if (inicio !== undefined && inicio !== "" && !ehData(inicio)) throw new ErroEscala("Data de início inválida");
  if (!ehEvento(s)) {
    s.inicio = inicio || undefined;
    return;
  }
  if (!inicio || !fim || !ehData(fim)) throw new ErroEscala("Informe o início e o fim do evento");
  if (fim < inicio) throw new ErroEscala("O fim do evento não pode ser antes do início");
  if (diferencaDias(inicio, fim) > 30) throw new ErroEscala("O evento pode ter no máximo 31 dias");
  const fora = s.cultos.filter((c) => c.data && (c.data < inicio || c.data > fim));
  if (fora.length) throw new ErroEscala(`Há programação fora do novo período (${fora.map((c) => c.titulo).join(", ")}). Mude o dia delas antes.`);
  s.inicio = inicio;
  s.fim = fim;
  for (const c of s.cultos) if (c.data) c.dia = diferencaDias(inicio, c.data);
}

function culto(s: Semana, id: string): Culto {
  const c = s.cultos.find((x) => x.id === id);
  if (!c) throw new ErroEscala("Culto não encontrado");
  return c;
}
function vaga(c: Culto, id: string) {
  const v = c.vagas.find((x) => x.id === id);
  if (!v) throw new ErroEscala("Vaga não encontrada");
  return v;
}

/** Quem treina nunca fica sozinho nem aparece duas vezes no culto: sem titular na vaga, sai o aprendiz. */
function conferirAprendizes(s: Semana) {
  for (const c of s.cultos) {
    const titulares = new Set(c.vagas.map((v) => v.pessoaId));
    for (const v of c.vagas) if (v.aprendizId && (!v.pessoaId || titulares.has(v.aprendizId))) delete v.aprendizId;
  }
}

/**
 * Troca automática pedida pelo voluntário: só acontece se houver um substituto entre os
 * marcados como disponíveis naquele culto e que faça a função da vaga. Senão, devolve null
 * (o pedido vai para o líder).
 */
export function trocaAutomatica(
  atual: SemanaDoc,
  alvo: { cultoId: string; vagaId: string; pessoaId: string },
  ctx: Contexto,
): { semana: SemanaDoc; troca: Troca } | null {
  if (atual.status !== "publicada") return null;
  const { semana, trocas } = aplicarOperacao(atual, { tipo: "liberarVaga", ...alvo }, ctx);
  const troca = trocas[0];
  const entrou = troca?.entrou ? ctx.pessoas.find((p) => p.id === troca.entrou) : undefined;
  const v = semana.cultos.find((c) => c.id === alvo.cultoId)?.vagas.find((x) => x.id === alvo.vagaId);
  if (!troca || !entrou || !v || !faz(entrou, v)) return null;
  return { semana, troca };
}

export function aplicarOperacao(
  atual: SemanaDoc,
  op: Operacao,
  ctx: Contexto,
): { semana: SemanaDoc; trocas: Troca[] } {
  if (atual.status === "fechada") throw new ErroEscala("Esta semana está fechada e não pode mais ser alterada.");
  const s = structuredClone(atual);
  let trocas: Troca[] = [];
  // Depois de publicada, toda mudança de pessoa numa vaga fica registrada como troca.
  const registrar = s.status === "publicada";
  if (op.tipo === "sortear" || op.tipo === "resortear" || op.tipo === "naoPode" || op.tipo === "liberarVaga") respeitarIndisponiveis(s, ctx);

  switch (op.tipo) {
    case "editarSemana": {
      const { inicio, fim, ...resto } = op.campos;
      Object.assign(s, resto);
      if (inicio !== undefined || fim !== undefined) mudarDatas(s, inicio ?? s.inicio, fim ?? s.fim);
      break;
    }
    case "addCulto": {
      if (!op.titulo.trim()) throw new ErroEscala("Informe o nome do culto");
      const novo: Culto = { id: ctx.novoId(), titulo: op.titulo.trim(), turno: op.turno.trim(), dia: op.dia, vagas: [], disponiveis: [] };
      if (ehEvento(s)) {
        novo.data = diaDoEvento(s, op.data);
        novo.dia = diferencaDias(s.inicio!, novo.data);
        inserirPorData(s, novo);
      } else s.cultos.push(novo);
      break;
    }
    case "editarCulto": {
      const c = culto(s, op.cultoId);
      if (op.campos.titulo !== undefined) c.titulo = op.campos.titulo.trim() || c.titulo;
      if (op.campos.turno !== undefined) c.turno = op.campos.turno.trim();
      if (ehEvento(s) && op.campos.data !== undefined) {
        const data = diaDoEvento(s, op.campos.data);
        if (data !== c.data) {
          c.data = data;
          c.dia = diferencaDias(s.inicio!, data);
          s.cultos = s.cultos.filter((x) => x !== c);
          inserirPorData(s, c); // vai para o fim do novo dia
        }
      } else if (op.campos.dia !== undefined) c.dia = op.campos.dia;
      break;
    }
    case "moverCulto": {
      const i = s.cultos.findIndex((x) => x.id === op.cultoId);
      const j = i + op.direcao;
      if (i < 0 || j < 0 || j >= s.cultos.length) break;
      if (ehEvento(s) && s.cultos[i].data !== s.cultos[j].data) break; // no evento, só reordena dentro do mesmo dia
      [s.cultos[i], s.cultos[j]] = [s.cultos[j], s.cultos[i]];
      break;
    }
    case "removerCulto":
      culto(s, op.cultoId);
      s.cultos = s.cultos.filter((x) => x.id !== op.cultoId);
      break;
    case "addVaga":
      culto(s, op.cultoId).vagas.push({ id: ctx.novoId(), ...rotuloDaVaga(ctx, op.funcaoId, op.rotulo), pessoaId: null, travada: false });
      break;
    case "editarVaga": {
      const v = vaga(culto(s, op.cultoId), op.vagaId);
      const novo = rotuloDaVaga(ctx, op.funcaoId, op.rotulo);
      v.rotulo = novo.rotulo;
      if (novo.funcaoId) v.funcaoId = novo.funcaoId;
      else delete v.funcaoId;
      delete v.aprendizId; // o treinamento era da função anterior
      break;
    }
    case "removerVaga": {
      const c = culto(s, op.cultoId);
      vaga(c, op.vagaId);
      c.vagas = c.vagas.filter((v) => v.id !== op.vagaId);
      break;
    }
    case "disponivel": {
      const c = culto(s, op.cultoId);
      const data = dataDoCulto(s, c);
      if (op.marcado && indisponivelEm(ctx, op.pessoaId, data)) {
        const nome = ctx.pessoas.find((p) => p.id === op.pessoaId)?.nome;
        throw new ErroEscala(`${nome ? `${nome} avisou` : "Você avisou"} que não pode servir em ${ddmm(data!)}.`);
      }
      c.disponiveis = op.marcado
        ? [...new Set([...c.disponiveis, op.pessoaId])]
        : c.disponiveis.filter((id) => id !== op.pessoaId);
      break;
    }
    case "disponivelTodos": {
      const c = culto(s, op.cultoId);
      const data = dataDoCulto(s, c);
      c.disponiveis = op.marcado ? ctx.pessoas.map((p) => p.id).filter((id) => !indisponivelEm(ctx, id, data)) : [];
      break;
    }
    case "marcarHabituais": {
      // Só soma marcações (não desmarca ninguém) e só usa quem configurou os dias habituais.
      const ativos = new Set(ctx.pessoas.map((p) => p.id));
      const comDias = Object.entries(ctx.habituais ?? {}).filter(([id, dias]) => ativos.has(id) && dias.length);
      if (!comDias.length) throw new ErroEscala("Nenhum voluntário tem dias habituais configurados (tela Voluntários).");
      for (const c of s.cultos) {
        const diaSemana = c.data ? diaDaSemana(c.data) : c.dia;
        const data = dataDoCulto(s, c);
        const marcar = comDias.filter(([id, dias]) => dias.includes(diaSemana) && !indisponivelEm(ctx, id, data)).map(([id]) => id);
        c.disponiveis = [...new Set([...c.disponiveis, ...marcar])];
      }
      break;
    }
    case "definirVaga": {
      const c = culto(s, op.cultoId);
      const v = vaga(c, op.vagaId);
      if (op.pessoaId && c.vagas.some((x) => x !== v && (x.pessoaId === op.pessoaId || x.aprendizId === op.pessoaId)))
        throw new ErroEscala("Essa pessoa já está em outra vaga deste culto");
      if (registrar && v.pessoaId !== op.pessoaId)
        trocas = [{ cultoId: c.id, vagaId: v.id, saiu: v.pessoaId, entrou: op.pessoaId }];
      v.pessoaId = op.pessoaId;
      v.travada = op.pessoaId !== null; // escolha manual fica travada para o sorteio não mexer
      break;
    }
    case "definirAprendiz": {
      const c = culto(s, op.cultoId);
      const v = vaga(c, op.vagaId);
      if (!op.pessoaId) {
        delete v.aprendizId;
        break;
      }
      const p = ctx.pessoas.find((x) => x.id === op.pessoaId);
      if (!p || !aprende(p, v)) throw new ErroEscala("Essa pessoa não está em treinamento nesta função.");
      if (!v.pessoaId) throw new ErroEscala("Escolha primeiro quem vai servir: quem treina não fica sozinho.");
      if (c.vagas.some((x) => x.pessoaId === p.id || (x !== v && x.aprendizId === p.id))) throw new ErroEscala("Essa pessoa já está neste culto.");
      if (indisponivelEm(ctx, p.id, dataDoCulto(s, c))) throw new ErroEscala(`${p.nome} avisou que não pode servir nesta data.`);
      v.aprendizId = p.id;
      break;
    }
    case "travar":
      vaga(culto(s, op.cultoId), op.vagaId).travada = op.travada;
      break;
    case "sortear": {
      if (s.status !== "rascunho") throw new ErroEscala("A semana já foi publicada: use 🎲 ou \"Alguém não pode?\" para trocas.");
      Object.assign(s, sortear(s, ctx.pessoas, ctx.hist, ctx.rand));
      break;
    }
    case "resortear": {
      const r = resortearVaga(s, ctx.pessoas, ctx.hist, op.cultoId, op.vagaId, ctx.rand);
      Object.assign(s, r.semana);
      if (registrar) trocas = [r.troca];
      break;
    }
    case "naoPode": {
      let treinava = false;
      for (const c of s.cultos)
        for (const v of c.vagas)
          if (v.aprendizId === op.pessoaId) {
            delete v.aprendizId;
            c.disponiveis = c.disponiveis.filter((id) => id !== op.pessoaId);
            treinava = true;
          }
      const r = removerPessoa(s, ctx.pessoas, ctx.hist, op.pessoaId, ctx.rand);
      if (!r.trocas.length && !treinava) throw new ErroEscala("Essa pessoa não está escalada nesta semana.");
      Object.assign(s, r.semana);
      trocas = r.trocas;
      break;
    }
    case "liberarVaga": {
      const c = culto(s, op.cultoId);
      const v = vaga(c, op.vagaId);
      if (v.pessoaId !== op.pessoaId) throw new ErroEscala("Essa pessoa não está mais nesta vaga.");
      c.disponiveis = c.disponiveis.filter((id) => id !== op.pessoaId);
      const r = resortearVaga(s, ctx.pessoas, ctx.hist, op.cultoId, op.vagaId, ctx.rand);
      Object.assign(s, r.semana);
      trocas = [r.troca];
      break;
    }
  }
  conferirAprendizes(s);
  return { semana: s, trocas };
}
