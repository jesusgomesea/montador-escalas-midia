// Tudo o que se pode fazer numa semana, como funções puras: recebem a semana e devolvem
// a semana alterada (+ trocas a registrar). O servidor aplica, salva com o ETag e pronto.
import {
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
  | { tipo: "editarSemana"; campos: Partial<Pick<Semana, "titulo" | "referencia" | "versiculo" | "evitarMesmoDia">> }
  | { tipo: "addCulto"; titulo: string; turno: string; dia: number }
  | { tipo: "editarCulto"; cultoId: string; campos: Partial<Pick<Culto, "titulo" | "turno" | "dia">> }
  | { tipo: "moverCulto"; cultoId: string; direcao: -1 | 1 }
  | { tipo: "removerCulto"; cultoId: string }
  | { tipo: "addVaga"; cultoId: string; funcaoId?: string; rotulo?: string }
  | { tipo: "editarVaga"; cultoId: string; vagaId: string; funcaoId?: string; rotulo?: string }
  | { tipo: "removerVaga"; cultoId: string; vagaId: string }
  | { tipo: "disponivel"; cultoId: string; pessoaId: string; marcado: boolean }
  | { tipo: "disponivelTodos"; cultoId: string; marcado: boolean }
  | { tipo: "definirVaga"; cultoId: string; vagaId: string; pessoaId: string | null }
  | { tipo: "travar"; cultoId: string; vagaId: string; travada: boolean }
  | { tipo: "sortear" }
  | { tipo: "resortear"; cultoId: string; vagaId: string }
  | { tipo: "naoPode"; pessoaId: string };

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
  definirVaga: "editar",
  travar: "editar",
  sortear: "sortear",
  resortear: "sortear",
  naoPode: "trocar",
};

export type Contexto = {
  pessoas: Pessoa[]; // voluntários ativos (quem pode ser sorteado)
  hist: Historico;
  novoId: () => string;
  funcoes?: { id: string; emoji: string }[]; // funções cadastradas (para vagas por função)
  rand?: () => number;
};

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

  switch (op.tipo) {
    case "editarSemana":
      Object.assign(s, op.campos);
      break;
    case "addCulto":
      if (!op.titulo.trim()) throw new ErroEscala("Informe o nome do culto");
      s.cultos.push({ id: ctx.novoId(), titulo: op.titulo.trim(), turno: op.turno.trim(), dia: op.dia, vagas: [], disponiveis: [] });
      break;
    case "editarCulto": {
      const c = culto(s, op.cultoId);
      if (op.campos.titulo !== undefined) c.titulo = op.campos.titulo.trim() || c.titulo;
      if (op.campos.turno !== undefined) c.turno = op.campos.turno.trim();
      if (op.campos.dia !== undefined) c.dia = op.campos.dia;
      break;
    }
    case "moverCulto": {
      const i = s.cultos.findIndex((x) => x.id === op.cultoId);
      const j = i + op.direcao;
      if (i < 0 || j < 0 || j >= s.cultos.length) break;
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
      c.disponiveis = op.marcado
        ? [...new Set([...c.disponiveis, op.pessoaId])]
        : c.disponiveis.filter((id) => id !== op.pessoaId);
      break;
    }
    case "disponivelTodos":
      culto(s, op.cultoId).disponiveis = op.marcado ? ctx.pessoas.map((p) => p.id) : [];
      break;
    case "definirVaga": {
      const c = culto(s, op.cultoId);
      const v = vaga(c, op.vagaId);
      if (op.pessoaId && c.vagas.some((x) => x !== v && x.pessoaId === op.pessoaId))
        throw new ErroEscala("Essa pessoa já está em outra vaga deste culto");
      if (registrar && v.pessoaId !== op.pessoaId)
        trocas = [{ cultoId: c.id, vagaId: v.id, saiu: v.pessoaId, entrou: op.pessoaId }];
      v.pessoaId = op.pessoaId;
      v.travada = op.pessoaId !== null; // escolha manual fica travada para o sorteio não mexer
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
      const r = removerPessoa(s, ctx.pessoas, ctx.hist, op.pessoaId, ctx.rand);
      if (!r.trocas.length) throw new ErroEscala("Essa pessoa não está escalada nesta semana.");
      Object.assign(s, r.semana);
      trocas = r.trocas;
      break;
    }
  }
  return { semana: s, trocas };
}
