// Contas de acesso ao portal (admin e líderes). Chave: "usuarios/<nome.de.usuario>".
import { alterar, chaves, criar, ler, listar, novoId } from "./armazem.ts";
import { conferirSenha, gerarHash } from "../auth/senha.ts";
import type { Papel } from "../auth/permissoes.ts";
import { gerarUsuario, usuarioValido } from "../escala/usuario.ts";

export type Usuario = {
  id: string;
  nome: string; // nome completo
  usuario: string; // login, ex.: "claudio.silva"
  papel: Papel;
  senhaHash: string;
  ativo: boolean;
  voluntarioId?: string; // cadastro de voluntário desta pessoa (obrigatório no papel Voluntário)
  versaoSessao: number; // muda ao trocar senha/bloquear: derruba sessões abertas
  criadoEm: string;
  atualizadoEm: string;
};

/** O que pode sair do servidor (sem o hash da senha). */
export type UsuarioPublico = Omit<Usuario, "senhaHash" | "versaoSessao">;
export const publico = (u: Usuario): UsuarioPublico => ({
  id: u.id,
  nome: u.nome,
  usuario: u.usuario,
  papel: u.papel,
  ativo: u.ativo,
  ...(u.voluntarioId ? { voluntarioId: u.voluntarioId } : {}),
  criadoEm: u.criadoEm,
  atualizadoEm: u.atualizadoEm,
});

const PREFIXO = "usuarios/";
const chave = (usuario: string) => PREFIXO + usuario.toLowerCase();

export async function buscarUsuario(usuario: string): Promise<Usuario | null> {
  if (!usuarioValido(usuario.toLowerCase())) return null;
  return (await ler<Usuario>(chave(usuario)))?.dados ?? null;
}

export async function listarUsuarios(): Promise<Usuario[]> {
  const todos = await listar<Usuario>(PREFIXO);
  return todos.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

export async function existeAlgumUsuario(): Promise<boolean> {
  return (await chaves(PREFIXO)).length > 0;
}

/** Sugestão de login a partir do nome completo, sem repetir os existentes. */
export async function sugerirUsuario(nome: string): Promise<string> {
  const existentes = (await chaves(PREFIXO)).map((k) => k.slice(PREFIXO.length));
  return gerarUsuario(nome, existentes);
}

export async function criarUsuario(entrada: {
  nome: string;
  papel: Papel;
  senha: string;
  usuario?: string; // se vazio, gera a partir do nome
  voluntarioId?: string;
}): Promise<Usuario> {
  const nome = entrada.nome.trim().replace(/\s+/g, " ");
  if (!nome) throw new Error("Informe o nome completo");
  const usuario = (entrada.usuario?.trim() || (await sugerirUsuario(nome))).toLowerCase();
  if (!usuarioValido(usuario)) throw new Error("Usuário inválido: use letras minúsculas, números e pontos (ex.: claudio.silva)");
  const agora = new Date().toISOString();
  const novo: Usuario = {
    id: novoId(),
    nome,
    usuario,
    papel: entrada.papel,
    senhaHash: await gerarHash(entrada.senha),
    ativo: true,
    ...(entrada.voluntarioId ? { voluntarioId: entrada.voluntarioId } : {}),
    versaoSessao: 1,
    criadoEm: agora,
    atualizadoEm: agora,
  };
  if (!(await criar(chave(usuario), novo))) throw new Error(`O usuário "${usuario}" já existe`);
  return novo;
}

export async function atualizarUsuario(
  usuario: string,
  // voluntarioId: null desliga a conta do voluntário
  mudancas: { nome?: string; papel?: Papel; ativo?: boolean; senha?: string; voluntarioId?: string | null },
): Promise<Usuario> {
  const senhaHash = mudancas.senha ? await gerarHash(mudancas.senha) : undefined;
  return alterar<Usuario>(chave(usuario), (u) => {
    const derruba = senhaHash !== undefined || (mudancas.ativo === false && u.ativo) || (mudancas.papel && mudancas.papel !== u.papel);
    const novo: Usuario = {
      ...u,
      nome: mudancas.nome?.trim() || u.nome,
      papel: mudancas.papel ?? u.papel,
      ativo: mudancas.ativo ?? u.ativo,
      senhaHash: senhaHash ?? u.senhaHash,
      versaoSessao: derruba ? u.versaoSessao + 1 : u.versaoSessao,
      atualizadoEm: new Date().toISOString(),
    };
    if (mudancas.voluntarioId === null) delete novo.voluntarioId;
    else if (mudancas.voluntarioId) novo.voluntarioId = mudancas.voluntarioId;
    return novo;
  });
}

/** Troca a própria senha, conferindo a atual. Derruba as outras sessões. */
export async function trocarPropriaSenha(usuario: string, atual: string, nova: string): Promise<Usuario> {
  const u = await buscarUsuario(usuario);
  if (!u || !(await conferirSenha(atual, u.senhaHash))) throw new Error("A senha atual não confere.");
  if (atual === nova) throw new Error("A nova senha precisa ser diferente da atual.");
  return atualizarUsuario(usuario, { senha: nova });
}
