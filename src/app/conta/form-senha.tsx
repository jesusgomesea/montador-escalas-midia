"use client";
import { useActionState, useEffect, useRef } from "react";
import { trocarMinhaSenha, type EstadoSenha } from "./actions";

export function FormSenha() {
  const [estado, enviar, pendente] = useActionState<EstadoSenha, FormData>(trocarMinhaSenha, undefined);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (estado?.ok) form.current?.reset();
  }, [estado]);

  return (
    <form ref={form} action={enviar} className="cartao flex flex-col gap-3">
      <h2 className="text-lg font-black">Trocar minha senha</h2>
      <label className="rotulo">
        Senha atual
        <input name="atual" type="password" required autoComplete="current-password" className="campo" />
      </label>
      <label className="rotulo">
        Nova senha <span className="font-normal text-suave">(mín. 8 caracteres)</span>
        <input name="nova" type="password" required minLength={8} autoComplete="new-password" className="campo" />
      </label>
      <label className="rotulo">
        Repita a nova senha
        <input name="confirma" type="password" required minLength={8} autoComplete="new-password" className="campo" />
      </label>
      {estado?.erro && (
        <p role="alert" className="text-sm font-semibold text-marca">
          {estado.erro}
        </p>
      )}
      {estado?.ok && (
        <p role="status" className="text-sm font-semibold">
          ✅ Senha trocada. Outros aparelhos precisarão entrar de novo.
        </p>
      )}
      <button type="submit" className="botao self-start" disabled={pendente}>
        {pendente ? "Salvando…" : "Salvar nova senha"}
      </button>
    </form>
  );
}
