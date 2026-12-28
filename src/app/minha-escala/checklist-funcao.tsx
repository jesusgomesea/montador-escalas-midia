"use client";
// Checklist da função dentro da vaga. O que foi marcado fica só neste aparelho.
import { useSyncExternalStore } from "react";
import { MOMENTOS, nomeMomento, totalItens, type Checklist } from "@/lib/escala/checklist.ts";
import { Icone } from "../icones";

const ouvintes = new Set<() => void>();
const assinar = (cb: () => void) => {
  ouvintes.add(cb);
  return () => void ouvintes.delete(cb);
};
const ler = (chave: string) => {
  try {
    return localStorage.getItem(chave) ?? "[]";
  } catch {
    return "[]";
  }
};

export function ChecklistFuncao({ chave, funcao, checklist }: { chave: string; funcao: string; checklist: Checklist }) {
  const guardado = useSyncExternalStore(assinar, () => ler(`checklist:${chave}`), () => "[]");
  const feitos = new Set<string>(JSON.parse(guardado));
  const total = totalItens(checklist);
  const n = MOMENTOS.reduce((s, m) => s + checklist[m].filter((i) => feitos.has(`${m}:${i}`)).length, 0);
  const alternar = (id: string) => {
    const novo = new Set(feitos);
    if (!novo.delete(id)) novo.add(id);
    try {
      localStorage.setItem(`checklist:${chave}`, JSON.stringify([...novo]));
    } catch {}
    ouvintes.forEach((cb) => cb());
  };
  return (
    <details className="border-t border-borda">
      <summary className="flex min-h-12 items-center justify-between gap-4 font-semibold">
        <span>
          Checklist de {funcao}{" "}
          <span className="ml-1 font-normal text-suave tabular-nums">
            {n} de {total}
          </span>
        </span>
        <Icone nome="abre" className="seta-abre size-5 text-suave" />
      </summary>
      <div className="flex flex-col gap-5 pt-1 pb-3">
        {MOMENTOS.filter((m) => checklist[m].length).map((m) => (
          <fieldset key={m}>
            <legend className="text-sm font-semibold text-suave">{nomeMomento[m]}</legend>
            {checklist[m].map((item) => {
              const id = `${m}:${item}`;
              const ok = feitos.has(id);
              return (
                <label key={id} className="flex min-h-11 cursor-pointer items-center gap-3 py-1">
                  <input type="checkbox" checked={ok} onChange={() => alternar(id)} className="size-5 shrink-0 accent-texto" />
                  <span className={ok ? "text-suave line-through" : ""}>{item}</span>
                </label>
              );
            })}
          </fieldset>
        ))}
      </div>
    </details>
  );
}
