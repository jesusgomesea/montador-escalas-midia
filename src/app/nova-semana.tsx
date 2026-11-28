"use client";
import { useActionState, useState } from "react";
import { novaSemana } from "./semanas/actions";

export function NovaSemana({ modelos }: { modelos: { id: string; nome: string }[] }) {
  const [aberto, setAberto] = useState(false);
  const [estado, acao, enviando] = useActionState(novaSemana, undefined);

  if (!aberto)
    return (
      <button className="botao self-start" onClick={() => setAberto(true)}>
        + Nova semana
      </button>
    );

  return (
    <form action={acao} className="cartao flex flex-col gap-3">
      <h2 className="text-lg font-black">Nova semana</h2>
      <label className="rotulo">
        Título
        <input name="titulo" defaultValue="ESCALA DA SEMANA" className="campo" />
      </label>
      <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
        <label className="rotulo">
          Referência
          <input name="referencia" placeholder="Salmos 37:5" className="campo" />
        </label>
        <label className="rotulo">
          Versículo
          <input name="versiculo" placeholder="Entrega o teu caminho ao Senhor…" className="campo" />
        </label>
      </div>
      {modelos.length > 0 && (
        <label className="rotulo">
          Começar a partir de um modelo
          <select name="modeloId" className="campo" defaultValue="">
            <option value="">Semana vazia</option>
            {modelos.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nome}
              </option>
            ))}
          </select>
        </label>
      )}
      {estado?.erro && <p className="text-sm font-semibold text-marca">{estado.erro}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={enviando} className="botao">
          {enviando ? "Criando…" : "Criar semana"}
        </button>
        <button type="button" className="botao-secundario" onClick={() => setAberto(false)}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
