"use server";
// Voluntários (Admin e Líder) e funções (só Admin). Permissão conferida em cada ação.
import { exigirPermissao } from "@/lib/auth/servidor.ts";
import {
  atualizarFuncao,
  atualizarVoluntario,
  criarFuncao,
  criarVoluntario,
  listarFuncoes,
  listarVoluntarios,
  removerFuncao,
  type Funcao,
  type Voluntario,
} from "@/lib/dados/escala.ts";

export type Dados = { voluntarios: Voluntario[]; funcoes: Funcao[] };
type Resposta = ({ ok: true } & Dados) | { ok: false; erro: string };

async function executar(fn: () => Promise<unknown>): Promise<Resposta> {
  try {
    await fn();
    const [voluntarios, funcoes] = await Promise.all([listarVoluntarios(), listarFuncoes()]);
    return { ok: true, voluntarios, funcoes };
  } catch (e) {
    return { ok: false, erro: (e as Error).message };
  }
}

export async function novoVoluntario(nome: string, habilidades: string[]): Promise<Resposta> {
  return executar(async () => {
    await exigirPermissao("voluntario", "criar");
    const v = await criarVoluntario(nome);
    if (habilidades.length) await atualizarVoluntario(v.id, { habilidades });
  });
}

export async function editarVoluntario(
  id: string,
  m: { nome?: string; habilidades?: string[]; diasHabituais?: number[]; ativo?: boolean },
): Promise<Resposta> {
  return executar(async () => {
    await exigirPermissao("voluntario", "editar");
    await atualizarVoluntario(id, m);
  });
}

export async function novaFuncao(emoji: string, nome: string): Promise<Resposta> {
  return executar(async () => {
    await exigirPermissao("funcao", "criar");
    await criarFuncao(emoji, nome);
  });
}

export async function editarFuncao(id: string, emoji: string, nome: string): Promise<Resposta> {
  return executar(async () => {
    await exigirPermissao("funcao", "editar");
    await atualizarFuncao(id, emoji, nome);
  });
}

export async function apagarFuncao(id: string): Promise<Resposta> {
  return executar(async () => {
    await exigirPermissao("funcao", "remover");
    await removerFuncao(id);
  });
}
