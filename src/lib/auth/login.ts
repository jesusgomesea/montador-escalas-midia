// Conferência de usuário + senha, com limite de tentativas.
// Depois de 5 senhas erradas seguidas, o usuário fica 15 minutos sem conseguir entrar.
import { apagar, gravar, ler } from "../dados/armazem.ts";
import { buscarUsuario, type Usuario } from "../dados/usuarios.ts";
import { conferirSenha, hashParaUsuarioInexistente } from "./senha.ts";
import { lerToken } from "./sessao.ts";

export const MAX_TENTATIVAS = 5;
export const BLOQUEIO_MS = 15 * 60 * 1000;

type Tentativas = { falhas: number; ultima: number };
const chaveTentativas = (usuario: string) => `login-tentativas/${usuario}`;

export type ResultadoLogin =
  | { ok: true; usuario: Usuario }
  | { ok: false; erro: "credenciais" | "bloqueado" | "inativo" };

export async function autenticar(usuarioDigitado: string, senha: string, agora = Date.now()): Promise<ResultadoLogin> {
  const login = usuarioDigitado.trim().toLowerCase();
  const t = (await ler<Tentativas>(chaveTentativas(login)))?.dados;
  if (t && t.falhas >= MAX_TENTATIVAS && agora - t.ultima < BLOQUEIO_MS) return { ok: false, erro: "bloqueado" };

  const u = await buscarUsuario(login);
  // Mesmo sem usuário, confere um hash qualquer: a resposta demora o mesmo e não revela quem existe.
  const certo = await conferirSenha(senha, u?.senhaHash ?? (await hashParaUsuarioInexistente()));

  if (!u || !certo) {
    const falhas = t && agora - t.ultima < BLOQUEIO_MS ? t.falhas + 1 : 1;
    await gravar<Tentativas>(chaveTentativas(login), { falhas, ultima: agora });
    return { ok: false, erro: falhas >= MAX_TENTATIVAS ? "bloqueado" : "credenciais" };
  }
  if (t) await apagar(chaveTentativas(login));
  if (!u.ativo) return { ok: false, erro: "inativo" };
  return { ok: true, usuario: u };
}

/** Confere o cookie e a conta no armazém. Devolve a conta se a sessão ainda vale. */
export async function usuarioDaSessao(token: string | undefined, agora = Date.now()): Promise<Usuario | null> {
  const s = lerToken(token, agora);
  if (!s) return null;
  const u = await buscarUsuario(s.u);
  if (!u || !u.ativo || u.versaoSessao !== s.v) return null;
  return u;
}
