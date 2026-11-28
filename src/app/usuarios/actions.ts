"use server";
// Gestão de contas (só Admin). Cada ação confere a permissão no servidor.
import { exigirPermissao, iniciarSessao } from "@/lib/auth/servidor.ts";
import { motivoRecusa, type MudancaConta } from "@/lib/auth/contas.ts";
import { PAPEIS, type Papel } from "@/lib/auth/permissoes.ts";
import {
  atualizarUsuario,
  criarUsuario,
  listarUsuarios,
  publico,
  sugerirUsuario,
  type UsuarioPublico,
} from "@/lib/dados/usuarios.ts";

type Resposta = { ok: true; usuarios: UsuarioPublico[]; aviso?: string } | { ok: false; erro: string };

const papelValido = (p: unknown): p is Papel => typeof p === "string" && (PAPEIS as string[]).includes(p);
const lista = async () => (await listarUsuarios()).map(publico);

export async function sugerir(nome: string): Promise<string> {
  await exigirPermissao("usuario", "criar");
  if (!nome.trim()) return "";
  try {
    return await sugerirUsuario(nome);
  } catch {
    return "";
  }
}

export async function criarConta(dados: { nome: string; usuario: string; papel: string; senha: string }): Promise<Resposta> {
  try {
    await exigirPermissao("usuario", "criar");
    if (!papelValido(dados.papel)) throw new Error("Papel inválido.");
    const u = await criarUsuario({ nome: dados.nome, usuario: dados.usuario || undefined, papel: dados.papel, senha: dados.senha });
    return { ok: true, usuarios: await lista(), aviso: `Conta criada. Passe para ${u.nome.split(" ")[0]}: usuário "${u.usuario}" e a senha que você definiu.` };
  } catch (e) {
    return { ok: false, erro: (e as Error).message };
  }
}

export async function alterarConta(alvo: string, mudanca: MudancaConta): Promise<Resposta> {
  try {
    const eu = await exigirPermissao("usuario", mudanca.ativo !== undefined ? "bloquear" : "editar");
    if (mudanca.papel !== undefined && !papelValido(mudanca.papel)) throw new Error("Papel inválido.");
    const recusa = motivoRecusa(await listarUsuarios(), eu.usuario, alvo, mudanca);
    if (recusa) throw new Error(recusa);

    const atualizado = await atualizarUsuario(alvo, mudanca);
    // Trocar a própria senha derruba as sessões; renova a deste aparelho para continuar logado.
    if (alvo === eu.usuario) await iniciarSessao(atualizado);

    const aviso =
      mudanca.senha !== undefined
        ? alvo === eu.usuario
          ? "Sua senha foi trocada. Outros aparelhos precisarão entrar de novo."
          : `Senha de "${alvo}" trocada. A pessoa precisará entrar de novo com a senha nova.`
        : mudanca.ativo === false
          ? `"${alvo}" foi bloqueado e saiu de todos os aparelhos.`
          : mudanca.ativo === true
            ? `"${alvo}" foi desbloqueado.`
            : undefined;
    return { ok: true, usuarios: await lista(), aviso };
  } catch (e) {
    return { ok: false, erro: (e as Error).message };
  }
}
