"use client";
import { useActionState } from "react";
import { entrar } from "./actions";

export function FormularioLogin() {
  const [estado, acao, enviando] = useActionState(entrar, undefined);

  return (
    <form action={acao} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm font-semibold">
        Usuário
        <input
          name="usuario"
          defaultValue={estado?.usuario}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="nome.sobrenome"
          required
          className="campo"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        Senha
        <input name="senha" type="password" autoComplete="current-password" required className="campo" />
      </label>
      {estado?.erro && (
        <p role="alert" className="text-sm font-semibold text-marca">
          {estado.erro}
        </p>
      )}
      <button type="submit" disabled={enviando} className="botao mt-1">
        {enviando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
