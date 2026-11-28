import Link from "next/link";
import { nomePapel, pode } from "@/lib/auth/permissoes.ts";
import type { UsuarioPublico } from "@/lib/dados/usuarios.ts";
import { sair } from "./login/actions";
import { Logo } from "./logo";
import { BotaoTema } from "./tema";

/** Barra do topo (cromo): logo, navegação, quem está logado, tema e sair.
 *  No celular a navegação desce para uma segunda linha dentro da própria barra. */
export function Topo({ usuario }: { usuario: UsuarioPublico }) {
  const links = [
    { href: "/", texto: "Semanas", mostrar: true },
    { href: "/voluntarios", texto: "Voluntários", mostrar: pode(usuario.papel, "voluntario", "ver") },
    { href: "/usuarios", texto: "Usuários", mostrar: pode(usuario.papel, "usuario", "ver") },
  ].filter((l) => l.mostrar);

  return (
    <header className="cromo sticky top-3 z-20 flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 sm:px-4">
      <Link href="/" aria-label="Início" className="shrink-0">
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
        <div className="hidden min-w-0 text-right md:block">
          <p className="truncate text-sm font-bold leading-tight">{usuario.nome.split(" ")[0]}</p>
          <p className="truncate text-xs text-suave">{nomePapel[usuario.papel]}</p>
        </div>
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
