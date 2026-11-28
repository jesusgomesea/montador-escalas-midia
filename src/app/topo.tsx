import Link from "next/link";
import { nomePapel, pode } from "@/lib/auth/permissoes.ts";
import type { UsuarioPublico } from "@/lib/dados/usuarios.ts";
import { sair } from "./login/actions";
import { Logo } from "./logo";
import { BotaoTema } from "./tema";

/** Barra do topo (cromo): logo, quem está logado, tema e sair. */
export function Topo({ usuario }: { usuario: UsuarioPublico }) {
  return (
    <header className="cromo sticky top-3 z-20 flex items-center justify-between gap-3 px-4 py-2.5">
      <Link href="/" aria-label="Início" className="shrink-0">
        <Logo className="h-9 w-auto sm:h-11" />
      </Link>
      <div className="flex min-w-0 items-center gap-2">
        {pode(usuario.papel, "usuario", "ver") && (
          <Link href="/usuarios" className="botao-secundario">
            Usuários
          </Link>
        )}
        <div className="hidden min-w-0 text-right sm:block">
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
