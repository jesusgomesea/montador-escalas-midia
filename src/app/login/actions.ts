"use server";
import { redirect } from "next/navigation";
import { autenticar } from "@/lib/auth/login.ts";
import { encerrarSessao, iniciarSessao } from "@/lib/auth/servidor.ts";

export type EstadoLogin = { erro?: string; usuario?: string } | undefined;

const mensagens = {
  credenciais: "Usuário ou senha incorretos.",
  bloqueado: "Muitas tentativas erradas. Aguarde 15 minutos e tente de novo.",
  inativo: "Esta conta está bloqueada. Fale com o administrador.",
} as const;

export async function entrar(_: EstadoLogin, form: FormData): Promise<EstadoLogin> {
  const usuario = String(form.get("usuario") ?? "").trim();
  const senha = String(form.get("senha") ?? "");
  if (!usuario || !senha) return { erro: "Preencha usuário e senha.", usuario };

  const r = await autenticar(usuario, senha);
  if (!r.ok) return { erro: mensagens[r.erro], usuario };

  await iniciarSessao(r.usuario);
  // Voluntário vai direto para a própria escala (a home redirecionaria de qualquer forma).
  redirect(r.usuario.papel === "voluntario" && r.usuario.voluntarioId ? "/minha-escala" : "/");
}

export async function sair() {
  await encerrarSessao();
  redirect("/login");
}
