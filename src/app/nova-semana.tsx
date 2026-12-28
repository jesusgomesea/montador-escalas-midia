"use client";
// Criar uma escala: semana normal (com data de início) ou evento (conferência, acampamento...).
import { useActionState, useState } from "react";
import { proximoDomingo, rotuloCurto, somarDias } from "@/lib/escala/datas.ts";
import { sugestoesParaSemana, type Programacao } from "@/lib/escala/avisos-semana.ts";
import { novaSemana } from "./semanas/actions";

type Tipo = "semana" | "evento";

export function NovaSemana({ modelos, programacoes = [] }: { modelos: { id: string; nome: string }[]; programacoes?: Programacao[] }) {
  const [aberto, setAberto] = useState<Tipo | null>(null);
  const [estado, acao, enviando] = useActionState(novaSemana, undefined);
  const [inicio, setInicio] = useState(() => proximoDomingo());
  const [fim, setFim] = useState(() => somarDias(proximoDomingo(), 2));

  if (!aberto)
    return (
      <div className="flex flex-wrap gap-3">
        <button className="botao" onClick={() => setAberto("semana")}>
          + Nova semana
        </button>
        <button className="botao-secundario" onClick={() => setAberto("evento")}>
          + Novo evento
        </button>
      </div>
    );

  const evento = aberto === "evento";
  const doAviso = evento ? [] : sugestoesParaSemana(programacoes, inicio, []);
  return (
    <form action={acao} className="flex w-full basis-full flex-col gap-6 border-t border-texto pt-8">
      <input type="hidden" name="tipo" value={aberto} />
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2">
        <h2 className="titulo-secao">{evento ? "Novo evento" : "Nova semana"}</h2>
        <div className="flex gap-6" role="tablist" aria-label="Tipo de escala">
          {(["semana", "evento"] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={aberto === t} onClick={() => setAberto(t)} className="aba">
              {t === "semana" ? "Semana" : "Evento"}
            </button>
          ))}
        </div>
      </div>
      {evento && (
        <p className="apoio max-w-2xl">Conferência, acampamento, congresso… Os dias são criados a partir das datas, e cada culto ou programação fica no seu dia.</p>
      )}
      <label className="rotulo">
        {evento ? "Nome do evento" : "Título"}
        <input
          key={aberto}
          name="titulo"
          defaultValue={evento ? "" : "ESCALA DA SEMANA"}
          placeholder={evento ? "Ex.: Conferência de Jovens 2027" : ""}
          required={evento}
          className="campo"
        />
      </label>
      <div className="grid grid-cols-1 gap-x-6 gap-y-6 sm:grid-cols-2">
        <label className="rotulo">
          {evento ? "Primeiro dia" : "Início da semana"}
          <input
            type="date"
            name="inicio"
            value={inicio}
            onChange={(e) => {
              setInicio(e.target.value);
              if (e.target.value && fim < e.target.value) setFim(e.target.value);
            }}
            required={evento}
            className="campo"
          />
        </label>
        {evento && (
          <label className="rotulo">
            Último dia
            <input type="date" name="fim" value={fim} min={inicio} onChange={(e) => setFim(e.target.value)} required className="campo" />
          </label>
        )}
      </div>
      <div className="grid grid-cols-1 gap-x-6 gap-y-6 sm:grid-cols-[1fr_2fr]">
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
            <option value="">{evento ? "Evento vazio" : "Semana vazia"}</option>
            {modelos.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nome}
              </option>
            ))}
          </select>
        </label>
      )}
      {doAviso.length > 0 && (
        <label className="flex items-start gap-3 text-[0.9375rem]">
          <input type="checkbox" name="usarAvisos" defaultChecked className="mt-0.5 size-5 accent-texto" />
          <span>
            <strong>Já criar os cultos a partir dos avisos</strong>
            <span className="block text-suave">{doAviso.map((s) => `${s.titulo} (${rotuloCurto(s.data)}${s.turno ? ` · ${s.turno}` : ""})`).join(" · ")}</span>
          </span>
        </label>
      )}
      {estado?.erro && <p className="text-sm font-semibold text-marca">{estado.erro}</p>}
      <div className="flex gap-3">
        <button type="submit" disabled={enviando} className="botao">
          {enviando ? "Criando…" : evento ? "Criar evento" : "Criar semana"}
        </button>
        <button type="button" className="botao-secundario" onClick={() => setAberto(null)}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
