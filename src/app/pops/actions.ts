"use server";
// Publicar, atualizar e remover POPs. Permissão conferida em cada ação.
import { exigirPermissao } from "@/lib/auth/servidor.ts";
import { atualizarPop, criarPop, listarPops, removerPop, type Pop } from "@/lib/dados/pops.ts";

type Resposta = { ok: true; pops: Pop[] } | { ok: false; erro: string };

async function executar(fn: () => Promise<unknown>): Promise<Resposta> {
  try {
    await fn();
    return { ok: true, pops: await listarPops() };
  } catch (e) {
    return { ok: false, erro: (e as Error).message };
  }
}

/** Sem `id` cria; com `id` atualiza (o arquivo é opcional ao atualizar). */
export async function publicarPop(form: FormData): Promise<Resposta> {
  return executar(async () => {
    const u = await exigirPermissao("pop", "publicar");
    const texto = (campo: string) => {
      const v = form.get(campo);
      return typeof v === "string" ? v : "";
    };
    const enviado = form.get("arquivo");
    const arquivo = enviado instanceof File && enviado.size ? { nome: enviado.name, conteudo: await enviado.arrayBuffer() } : null;
    const ficha = { codigo: texto("codigo"), titulo: texto("titulo"), versao: texto("versao"), descricao: texto("descricao") };
    const id = texto("id");
    if (id) return atualizarPop(id, ficha, arquivo, u.nome);
    if (!arquivo) throw new Error("Escolha o arquivo do POP.");
    return criarPop(ficha, arquivo, u.nome);
  });
}

export async function apagarPop(id: string): Promise<Resposta> {
  return executar(async () => {
    await exigirPermissao("pop", "remover");
    await removerPop(String(id));
  });
}
