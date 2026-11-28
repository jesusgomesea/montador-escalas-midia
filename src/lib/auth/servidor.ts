// Sessão no lado do Next (Server Components e Server Actions).
// Toda página/ação protegida deve chamar exigirUsuario() ou exigirPermissao() — o proxy
// só faz um filtro rápido pelo cookie e não substitui esta checagem.
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { usuarioDaSessao } from "./login.ts";
import { COOKIE_SESSAO, criarToken, DURACAO_SESSAO_S } from "./sessao.ts";
import { pode, type Acao, type Recurso } from "./permissoes.ts";
import { publico, type Usuario, type UsuarioPublico } from "../dados/usuarios.ts";

export const usuarioAtual = cache(async (): Promise<UsuarioPublico | null> => {
  await connection(); // sessão depende da hora atual: sempre na requisição, nunca pré-renderizada
  const token = (await cookies()).get(COOKIE_SESSAO)?.value;
  const u = await usuarioDaSessao(token);
  return u ? publico(u) : null;
});

export async function exigirUsuario(): Promise<UsuarioPublico> {
  const u = await usuarioAtual();
  if (!u) redirect("/login");
  return u;
}

export async function exigirPermissao<R extends Recurso>(recurso: R, acao: Acao<R>): Promise<UsuarioPublico> {
  const u = await exigirUsuario();
  if (!pode(u.papel, recurso, acao)) throw new Error("Você não tem permissão para isso.");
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
