"use client";
// Partes do topo que dependem do navegador: a seção atual marcada e o menu da conta.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Icone } from "./icones";
import { BotaoTema } from "./tema";

type Item = { href: string; texto: string };

export function Secoes({ links }: { links: Item[] }) {
  const caminho = usePathname();
  const atual = (href: string) => (href === "/" ? caminho === "/" || caminho.startsWith("/semanas") : caminho.startsWith(href));
  return (
    <nav aria-label="Seções" className="order-last flex w-full gap-5 overflow-x-auto [scrollbar-width:none] sm:order-none sm:w-auto sm:gap-7">
      {links.map((l) => (
        <Link key={l.href} href={l.href} aria-current={atual(l.href) ? "page" : undefined} className="aba shrink-0">
          {l.texto}
        </Link>
      ))}
    </nav>
  );
}

/** Menu com o nome da pessoa: conta, usuários (quem pode), tema e sair. */
export function MenuConta({ nome, papel, links, sair }: { nome: string; papel: string; links: Item[]; sair: () => Promise<void> }) {
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const fora = (e: PointerEvent) => {
      if (menu.current?.open && !menu.current.contains(e.target as Node)) menu.current.open = false;
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !menu.current?.open) return;
      menu.current.open = false;
      menu.current.querySelector("summary")?.focus();
    };
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", fora);
      document.removeEventListener("keydown", esc);
    };
  }, []);
  const item = "flex min-h-11 w-full cursor-pointer items-center gap-3 px-4 text-left text-[0.9375rem] font-medium hover:bg-superficie";
  return (
    <details ref={menu} className="relative">
      <summary className="flex min-h-11 items-center gap-1.5 text-[0.9375rem] font-semibold" aria-label={`Menu de ${nome}`}>
        <span className="max-w-32 truncate">{nome}</span>
        <Icone nome="abre" className="seta-abre size-4" />
      </summary>
      <div className="absolute right-0 z-30 mt-1 w-60 rounded-md border border-contorno bg-fundo py-2">
        <p className="px-4 pt-1 pb-2 text-sm text-suave">{papel}</p>
        {links.map((l) => (
          <Link key={l.href} href={l.href} className={item} onClick={() => menu.current && (menu.current.open = false)}>
            {l.texto}
          </Link>
        ))}
        <BotaoTema className={item} comTexto />
        <form action={sair} className="mt-2 border-t border-borda pt-2">
          <button type="submit" className={item}>
            Sair
          </button>
        </form>
      </div>
    </details>
  );
}
