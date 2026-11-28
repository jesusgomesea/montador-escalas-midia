"use client";
// Tema: segue o aparelho até o líder escolher no botão; a escolha fica gravada neste aparelho.
import { useSyncExternalStore } from "react";

const CHAVE = "tema";
type Tema = "light" | "dark";

/** Roda no <head> antes de pintar a página, para não piscar o tema errado. */
export const scriptTema = `try{var t=localStorage.getItem("${CHAVE}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

function temaAtual(): Tema {
  const escolhido = document.documentElement.dataset.theme;
  if (escolhido === "light" || escolhido === "dark") return escolhido;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

const ouvintes = new Set<() => void>();
function assinar(cb: () => void) {
  ouvintes.add(cb);
  const mq = matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", cb);
  return () => {
    ouvintes.delete(cb);
    mq.removeEventListener("change", cb);
  };
}

export function BotaoTema() {
  const tema = useSyncExternalStore(assinar, temaAtual, () => null);
  const trocar = () => {
    const novo: Tema = temaAtual() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = novo;
    try {
      localStorage.setItem(CHAVE, novo);
    } catch {}
    ouvintes.forEach((cb) => cb());
  };
  const rotulo = tema === "dark" ? "Usar tema claro" : "Usar tema escuro";
  return (
    <button type="button" onClick={trocar} className="botao-secundario size-10 !p-0 text-lg" title={rotulo} aria-label={rotulo}>
      <span aria-hidden="true">{tema === "dark" ? "☀️" : tema === "light" ? "🌙" : "◐"}</span>
    </button>
  );
}
