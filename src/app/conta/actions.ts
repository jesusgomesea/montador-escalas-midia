"use server";
import { exigirUsuario, iniciarSessao } from "@/lib/auth/servidor.ts";
import { trocarPropriaSenha } from "@/lib/dados/usuarios.ts";

export type EstadoSenha = { ok?: boolean; erro?: string } | undefined;

export async function trocarMinhaSenha(_: EstadoSenha, form: FormData): Promise<EstadoSenha> {
  try {
    const u = await exigirUsuario();
    const atual = String(form.get("atual") ?? "");
    const nova = String(form.get("nova") ?? "");
    if (nova !== String(form.get("confirma") ?? "")) throw new Error("A confirmação não bate com a nova senha.");
    const atualizado = await trocarPropriaSenha(u.usuario, atual, nova);
    await iniciarSessao(atualizado); // continua logado aqui; outros aparelhos saem
    return { ok: true };
  } catch (e) {
    return { erro: (e as Error).message };
  }
}
