import Link from "next/link";
import { nomePapel, pode } from "@/lib/auth/permissoes.ts";
import type { Sessao } from "@/lib/auth/servidor.ts";
import { avisosNaoLidos } from "./avisos-dados";
import { Icone } from "./icones";
import { sair } from "./login/actions";
import { Logo } from "./logo";
import { MenuConta, Secoes } from "./navegacao";

/** Barra do topo: logo, seções do dia a dia, avisos novos e o menu da conta.
 *  Contas e tema ficam no menu da pessoa. No celular as seções descem para uma segunda linha. */
export async function Topo({ usuario }: { usuario: Sessao }) {
  const avisos = (await avisosNaoLidos(usuario)).length;
  const temMinha = !!usuario.voluntarioId && pode(usuario, "pessoal", "ver");
  const veEscalas = pode(usuario, "escala", "ver");
  const links = [
    { href: "/", texto: "Semanas", mostrar: veEscalas },
    { href: "/minha-escala", texto: "Minha escala", mostrar: temMinha },
    { href: "/gerenciador-avisos", texto: "Avisos", mostrar: pode(usuario, "escala", "editar") },
    { href: "/voluntarios", texto: "Voluntários", mostrar: pode(usuario, "voluntario", "ver") },
    { href: "/relatorio", texto: "Relatório", mostrar: veEscalas },
    { href: "/pops", texto: "POPs", mostrar: pode(usuario, "pop", "ver") },
  ].filter((l) => l.mostrar);
  const conta = [
    { href: "/conta", texto: "Minha conta", mostrar: true },
    { href: "/usuarios", texto: "Usuários", mostrar: pode(usuario, "usuario", "ver") },
  ].filter((l) => l.mostrar);
  const rotuloAvisos = `${avisos} aviso${avisos === 1 ? "" : "s"} novo${avisos === 1 ? "" : "s"}`;

  return (
    <header className="sticky top-0 z-20 border-b border-borda bg-fundo">
      <div className="flex flex-wrap items-center gap-x-6 sm:gap-x-10">
        <Link href={veEscalas ? "/" : "/minha-escala"} aria-label="Início" className="shrink-0 py-3">
          <Logo className="h-9 w-auto sm:h-10" />
        </Link>
        <Secoes links={links.map(({ href, texto }) => ({ href, texto }))} />
        <div className="ml-auto flex items-center gap-4">
          {avisos > 0 && (
            <Link href="/#avisos" title={rotuloAvisos} aria-label={rotuloAvisos} className="inline-flex min-h-11 items-center gap-1 px-1 font-semibold text-marca">
              <Icone nome="sino" />
              <span className="text-sm tabular-nums">{avisos > 9 ? "9+" : avisos}</span>
            </Link>
          )}
          <MenuConta nome={usuario.nome.split(" ")[0]} papel={nomePapel[usuario.papel]} links={conta.map(({ href, texto }) => ({ href, texto }))} sair={sair} />
        </div>
      </div>
    </header>
  );
}
