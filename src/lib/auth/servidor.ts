// Sessão no lado do Next (Server Components e Server Actions).
// Toda página/ação protegida deve chamar exigirUsuario() ou exigirPermissao() — o proxy
// só faz um filtro rápido pelo cookie e não substitui esta checagem.
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { usuarioDaSessao } from "./login.ts";
import { COOKIE_SESSAO, criarToken, DURACAO_SESSAO_S } from "./sessao.ts";
import { pode, permissoesDe, type Acao, type Permissoes, type Recurso } from "./permissoes.ts";
import { publico, type Usuario, type UsuarioPublico } from "../dados/usuarios.ts";
import { lerConfigPermissoes } from "../dados/permissoes.ts";

/** Quem está logado + o que pode fazer (padrão do papel com os ajustes do Admin). */
export type Sessao = UsuarioPublico & { permissoes: Permissoes };

export const usuarioAtual = cache(async (): Promise<Sessao | null> => {
  await connection(); // sessão depende da hora atual: sempre na requisição, nunca pré-renderizada
  const token = (await cookies()).get(COOKIE_SESSAO)?.value;
  const u = await usuarioDaSessao(token);
  if (!u) return null;
  const config = u.papel === "admin" ? null : await lerConfigPermissoes();
  return { ...publico(u), permissoes: permissoesDe(u.papel, config?.papeis) };
});

export async function exigirUsuario(): Promise<Sessao> {
  const u = await usuarioAtual();
  if (!u) redirect("/login");
  return u;
}

export async function exigirPermissao<R extends Recurso>(recurso: R, acao: Acao<R>): Promise<Sessao> {
  const u = await exigirUsuario();
  if (!pode(u, recurso, acao)) throw new Error("Você não tem permissão para isso.");
  return u;
}

export async function iniciarSessao(u: Usuario) {
  (await cookies()).set(COOKIE_SESSAO, criarToken(u.usuario, u.versaoSessao), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DURACAO_SESSAO_S,
  });
}

export async function encerrarSessao() {
  (await cookies()).delete(COOKIE_SESSAO);
}
