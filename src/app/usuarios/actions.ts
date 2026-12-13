"use server";
// Gestão de contas e permissões (só Admin). Cada ação confere a permissão no servidor.
import { exigirPermissao, iniciarSessao } from "@/lib/auth/servidor.ts";
import { motivoRecusa, type MudancaConta } from "@/lib/auth/contas.ts";
import { PAPEIS, type ConfigPermissoes, type Papel } from "@/lib/auth/permissoes.ts";
import { listarVoluntarios } from "@/lib/dados/escala.ts";
import { restaurarPermissoesPadrao, salvarConfigPermissoes } from "@/lib/dados/permissoes.ts";
import {
  atualizarUsuario,
  criarUsuario,
  listarUsuarios,
  publico,
  sugerirUsuario,
  type Usuario,
  type UsuarioPublico,
} from "@/lib/dados/usuarios.ts";

type Resposta = { ok: true; usuarios: UsuarioPublico[]; aviso?: string } | { ok: false; erro: string };

const papelValido = (p: unknown): p is Papel => typeof p === "string" && (PAPEIS as readonly string[]).includes(p);
const lista = async () => (await listarUsuarios()).map(publico);

/** A tela Permissões é só do Admin, mesmo que ele libere Contas para o Líder. */
async function exigirAdmin() {
  const u = await exigirPermissao("usuario", "editar");
  if (u.papel !== "admin") throw new Error("Só o Admin ajusta as permissões dos papéis.");
  return u;
}

/** Confere o voluntário escolhido: existe e não está ligado a outra conta. */
async function validarLigacao(voluntarioId: string | undefined | null, papel: Papel, contas: Usuario[], dono?: string) {
  if (!voluntarioId) {
    if (papel === "voluntario") throw new Error("Escolha de qual voluntário é esta conta.");
    return;
  }
  if (!(await listarVoluntarios()).some((v) => v.id === voluntarioId)) throw new Error("Voluntário não encontrado. Atualize a página.");
  const outra = contas.find((c) => c.voluntarioId === voluntarioId && c.usuario !== dono);
  if (outra) throw new Error(`Esse voluntário já está ligado à conta "${outra.usuario}".`);
}

export async function sugerir(nome: string): Promise<string> {
  await exigirPermissao("usuario", "criar");
  if (!nome.trim()) return "";
  try {
    return await sugerirUsuario(nome);
  } catch {
    return "";
  }
}

export async function criarConta(dados: { nome: string; usuario: string; papel: string; senha: string; voluntarioId?: string }): Promise<Resposta> {
  try {
    const eu = await exigirPermissao("usuario", "criar");
    if (!papelValido(dados.papel)) throw new Error("Papel inválido.");
    if (dados.papel === "admin" && eu.papel !== "admin") throw new Error("Só um Admin pode criar outra conta de Admin.");
    await validarLigacao(dados.voluntarioId, dados.papel, await listarUsuarios());
    const u = await criarUsuario({
      nome: dados.nome,
      usuario: dados.usuario || undefined,
      papel: dados.papel,
      senha: dados.senha,
      voluntarioId: dados.voluntarioId || undefined,
    });
    return { ok: true, usuarios: await lista(), aviso: `Conta criada. Passe para ${u.nome.split(" ")[0]}: usuário "${u.usuario}" e a senha que você definiu.` };
  } catch (e) {
    return { ok: false, erro: (e as Error).message };
  }
}

export async function alterarConta(alvo: string, mudanca: MudancaConta & { voluntarioId?: string | null }): Promise<Resposta> {
  try {
    const eu = await exigirPermissao("usuario", mudanca.ativo !== undefined ? "bloquear" : "editar");
    if (mudanca.papel !== undefined && !papelValido(mudanca.papel)) throw new Error("Papel inválido.");
    const contas = await listarUsuarios();
    const recusa = motivoRecusa(contas, eu.usuario, alvo, mudanca, eu.papel === "admin");
    if (recusa) throw new Error(recusa);

    const conta = contas.find((c) => c.usuario === alvo);
    if (!conta) throw new Error("Conta não encontrada.");
    if (mudanca.papel !== undefined || mudanca.voluntarioId !== undefined) {
      const voluntarioId = mudanca.voluntarioId !== undefined ? mudanca.voluntarioId : conta.voluntarioId;
      await validarLigacao(voluntarioId, mudanca.papel ?? conta.papel, contas, alvo);
    }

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
            : mudanca.voluntarioId !== undefined
              ? mudanca.voluntarioId
                ? `"${alvo}" agora está ligado ao voluntário.`
                : `"${alvo}" não está mais ligado a um voluntário.`
              : undefined;
    return { ok: true, usuarios: await lista(), aviso };
  } catch (e) {
    return { ok: false, erro: (e as Error).message };
  }
}

export async function salvarPermissoes(config: ConfigPermissoes): Promise<{ ok: true; config: ConfigPermissoes } | { ok: false; erro: string }> {
  try {
    const u = await exigirAdmin();
    return { ok: true, config: await salvarConfigPermissoes(config, u.usuario) };
  } catch (e) {
    return { ok: false, erro: (e as Error).message };
  }
}

export async function restaurarPermissoes(): Promise<{ ok: true } | { ok: false; erro: string }> {
  try {
    await exigirAdmin();
    await restaurarPermissoesPadrao();
    return { ok: true };
  } catch (e) {
    return { ok: false, erro: (e as Error).message };
  }
}
