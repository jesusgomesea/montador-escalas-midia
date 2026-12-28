"use client";
// Tema: segue o aparelho até o líder escolher no botão; a escolha fica gravada neste aparelho.
import { useLayoutEffect, useSyncExternalStore } from "react";
import { Icone } from "./icones";

const CHAVE = "tema";
type Tema = "light" | "dark";

/**
 * Roda no <head> antes de pintar a página (e antes do React assumir):
 * 1. Remove o que o Netlify injeta no <head>: o comentário "This site is hosted on Netlify…"
 *    e a quebra de linha junto dele. Isso quebra a hidratação do React (erro #418), que então
 *    redesenha a página inteira e apaga o data-theme — por isso o tema "não ficava salvo" só
 *    no site publicado. (O React não põe comentários nem textos soltos no <head>.)
 * 2. Aplica o tema salvo, para não piscar o tema errado.
 */
export const scriptTema =
  `try{for(var n=document.head.firstChild;n;){var p=n.nextSibling;if((n.nodeType===8&&/netlify/i.test(n.data))||(n.nodeType===3&&!n.data.trim()))n.remove();n=p}}catch(e){}` +
  `try{var t=localStorage.getItem("${CHAVE}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

/**
 * Rede de segurança: se algo ainda fizer o React redesenhar a página (extensão do navegador,
 * outra injeção), o <html> perde o data-theme. Isto o devolve logo depois de montar.
 */
export function GuardaTema() {
  useLayoutEffect(() => {
    try {
      const t = localStorage.getItem(CHAVE);
      if ((t === "light" || t === "dark") && document.documentElement.dataset.theme !== t) document.documentElement.dataset.theme = t;
    } catch {}
  }, []);
  return null;
}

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

/** Só o ícone (páginas sem login) ou uma linha com texto (menu da conta). */
export function BotaoTema({ className = "botao-icone", comTexto }: { className?: string; comTexto?: boolean }) {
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
    <button type="button" onClick={trocar} className={className} title={comTexto ? undefined : rotulo} aria-label={rotulo}>
      {comTexto && rotulo}
      <Icone nome={tema === "dark" ? "sol" : "lua"} className={comTexto ? "ml-auto size-4" : "size-5"} />
    </button>
  );
}
