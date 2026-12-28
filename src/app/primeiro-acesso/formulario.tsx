"use client";
import { useActionState } from "react";
import { criarPrimeiroAdmin } from "./actions";

export function FormularioPrimeiroAcesso() {
  const [estado, acao, enviando] = useActionState(criarPrimeiroAdmin, undefined);
  return (
    <form action={acao} className="flex flex-col gap-5">
      <label className="rotulo">
        Código de primeiro acesso
        <input name="codigo" type="password" autoComplete="off" required className="campo" />
      </label>
      <label className="rotulo">
        Seu nome completo
        <input name="nome" defaultValue={estado?.nome} autoComplete="name" required className="campo" />
      </label>
      <label className="rotulo">
        <span>Usuário <span className="font-normal text-suave">(vazio = gerado do nome, ex.: claudio.silva)</span></span>
        <input name="usuario" defaultValue={estado?.usuario} autoCapitalize="none" spellCheck={false} className="campo" />
      </label>
      <label className="rotulo">
        <span>Senha <span className="font-normal text-suave">(mín. 8 caracteres)</span></span>
        <input name="senha" type="password" autoComplete="new-password" minLength={8} required className="campo" />
      </label>
      <label className="rotulo">
        Repita a senha
        <input name="senha2" type="password" autoComplete="new-password" minLength={8} required className="campo" />
      </label>
      {estado?.erro && (
        <p role="alert" className="text-sm font-semibold text-marca">
          {estado.erro}
        </p>
      )}
      <button type="submit" disabled={enviando} className="botao mt-2">
        {enviando ? "Criando…" : "Criar conta de Admin"}
      </button>
    </form>
  );
}
