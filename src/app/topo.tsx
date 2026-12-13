import Link from "next/link";
import { nomePapel, pode } from "@/lib/auth/permissoes.ts";
import type { Sessao } from "@/lib/auth/servidor.ts";
import { avisosNaoLidos } from "./avisos-dados";
import { sair } from "./login/actions";
import { Logo } from "./logo";
import { BotaoTema } from "./tema";

/** Barra do topo (cromo): logo, navegação, quem está logado, tema e sair.
 *  No celular a navegação desce para uma segunda linha dentro da própria barra. */
export async function Topo({ usuario }: { usuario: Sessao }) {
  const avisos = (await avisosNaoLidos(usuario)).length;
  const temMinha = !!usuario.voluntarioId && pode(usuario, "pessoal", "ver");
  const veEscalas = pode(usuario, "escala", "ver");
  const links = [
    { href: "/", texto: "Semanas", mostrar: veEscalas },
    { href: "/minha-escala", texto: "Minha escala", mostrar: temMinha },
    { href: "/voluntarios", texto: "Voluntários", mostrar: pode(usuario, "voluntario", "ver") },
    { href: "/relatorio", texto: "Relatório", mostrar: veEscalas },
    { href: "/gerenciador-avisos", texto: "Avisos", mostrar: pode(usuario, "escala", "editar") },
    { href: "/usuarios", texto: "Usuários", mostrar: pode(usuario, "usuario", "ver") },
  ].filter((l) => l.mostrar);

  return (
    <header className="cromo sticky top-3 z-20 flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 sm:px-4">
      <Link href={veEscalas ? "/" : "/minha-escala"} aria-label="Início" className="shrink-0">
        <Logo className="h-9 w-auto sm:h-11" />
      </Link>
      {/* No celular desce para a 2ª linha; em telas muito estreitas rola de lado em vez de alargar a página. */}
      <nav aria-label="Seções" className="order-last -mx-1 flex w-full gap-0.5 overflow-x-auto [scrollbar-width:none] sm:order-none sm:mx-0 sm:w-auto">
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="inline-flex min-h-10 shrink-0 items-center rounded-full px-2 text-[0.8125rem] font-bold text-suave transition hover:bg-superficie hover:text-marca min-[360px]:px-2.5 min-[360px]:text-sm sm:px-3"
          >
            {l.texto}
          </Link>
        ))}
      </nav>
      <div className="ml-auto flex min-w-0 items-center gap-2">
        <Link href="/conta" title="Minha conta (trocar senha)" className="hidden min-w-0 rounded-xl px-2 py-0.5 text-right transition hover:bg-superficie md:block">
          <p className="truncate text-sm font-bold leading-tight">{usuario.nome.split(" ")[0]}</p>
          <p className="truncate text-xs text-suave">{nomePapel[usuario.papel]}</p>
        </Link>
        {avisos > 0 && (
          <Link
            href="/#avisos"
            title={`${avisos} aviso${avisos === 1 ? "" : "s"} novo${avisos === 1 ? "" : "s"}`}
            aria-label={`${avisos} aviso${avisos === 1 ? "" : "s"} novo${avisos === 1 ? "" : "s"}`}
            className="relative inline-flex size-10 shrink-0 items-center justify-center rounded-full text-lg transition hover:bg-superficie"
          >
            <span aria-hidden="true">🔔</span>
            <span className="absolute -top-0.5 -right-0.5 min-w-5 rounded-full bg-marca-solida px-1 text-center text-[0.7rem] leading-5 font-black text-white">
              {avisos > 9 ? "9+" : avisos}
            </span>
          </Link>
        )}
        <BotaoTema />
        <form action={sair}>
          <button type="submit" className="botao-secundario">
            Sair
          </button>
        </form>
      </div>
    </header>
  );
}
