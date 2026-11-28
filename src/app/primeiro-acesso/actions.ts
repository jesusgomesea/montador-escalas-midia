"use server";
import { redirect } from "next/navigation";
import { usarPrimeiroAcesso } from "@/lib/auth/primeiro-acesso.ts";
import { iniciarSessao } from "@/lib/auth/servidor.ts";

export type EstadoPrimeiroAcesso = { erro?: string; nome?: string; usuario?: string } | undefined;

export async function criarPrimeiroAdmin(_: EstadoPrimeiroAcesso, form: FormData): Promise<EstadoPrimeiroAcesso> {
  const nome = String(form.get("nome") ?? "").trim();
  const usuario = String(form.get("usuario") ?? "").trim().toLowerCase();
  const senha = String(form.get("senha") ?? "");
  const volta = { nome, usuario };
  if (senha !== String(form.get("senha2") ?? "")) return { erro: "As senhas não conferem.", ...volta };
  try {
    const u = await usarPrimeiroAcesso(String(form.get("codigo") ?? ""), { nome, usuario: usuario || undefined, senha });
    await iniciarSessao(u);
  } catch (e) {
    return { erro: (e as Error).message, ...volta };
  }
  redirect("/");
}
