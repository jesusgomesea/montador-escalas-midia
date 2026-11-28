// Avisos para os líderes no portal (ex.: troca automática feita por um voluntário).
//   avisos/<ts-id>   um aviso; "lidoPor" guarda quem já viu
import { alterar, gravar, listar, novoId } from "./armazem.ts";

export type Aviso = {
  id: string;
  tipo: "troca-automatica" | "pedido-troca";
  semanaId: string;
  titulo: string;
  texto: string;
  criadoEm: string;
  lidoPor: string[];
};

const DIAS_GUARDADOS = 30;
const chave = (a: Pick<Aviso, "id" | "criadoEm">) => `avisos/${a.criadoEm.replace(/[^0-9]/g, "")}-${a.id}`;

export async function criarAviso(a: Pick<Aviso, "tipo" | "semanaId" | "titulo" | "texto">): Promise<Aviso> {
  const novo: Aviso = { ...a, id: novoId(), criadoEm: new Date().toISOString(), lidoPor: [] };
  await gravar(chave(novo), novo);
  return novo;
}

/** Avisos dos últimos 30 dias, mais novos primeiro. */
export async function listarAvisos(agora = new Date()): Promise<Aviso[]> {
  const limite = new Date(agora.getTime() - DIAS_GUARDADOS * 86_400_000).toISOString();
  const todos = await listar<Aviso>("avisos/");
  return todos.filter((a) => a.criadoEm >= limite).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
}

export async function marcarLido(ids: string[], usuario: string): Promise<void> {
  const todos = await listar<Aviso>("avisos/");
  for (const a of todos)
    if (ids.includes(a.id) && !a.lidoPor.includes(usuario))
      await alterar<Aviso>(chave(a), (x) => ({ ...x, lidoPor: [...new Set([...x.lidoPor, usuario])] }));
}
