// Tela do voluntário: as próprias escalas, quando pode servir e pedidos de troca.
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { exigirUsuario } from "@/lib/auth/servidor.ts";
import { pode } from "@/lib/auth/permissoes.ts";
import { Secao } from "../secao";
import { Topo } from "../topo";
import { MinhaEscala } from "./conteudo";
import { LembretesAparelho } from "./lembretes-aparelho";

export const metadata: Metadata = { title: "Minha escala · Mídia IBN Teresina" };

export default function PaginaMinhaEscala() {
  return (
    <main className="pagina">
      <Suspense fallback={<p className="apoio py-10">Carregando sua escala…</p>}>
        <Conteudo />
      </Suspense>
    </main>
  );
}

async function Conteudo() {
  const u = await exigirUsuario();
  const cabecalho = (
    <>
      <Topo usuario={u} />
      <header className="cabecalho-pagina">
        <div className="flex flex-col gap-2">
          <h1 className="titulo-pagina">Olá, {u.nome.split(" ")[0]}</h1>
          <p className="apoio">Sua escala no Ministério de Mídia</p>
        </div>
      </header>
    </>
  );

  if (!pode(u, "pessoal", "ver") || !u.voluntarioId)
    return (
      <>
        {cabecalho}
        <Secao
          titulo="Sua conta ainda não está ligada a um voluntário"
          apoio="Peça ao Admin para ligar sua conta ao seu nome no cadastro de voluntários. Enquanto isso, veja a escala publicada."
          larga
        >
          <Link href="/escala" className="botao-secundario">
            Ver a escala publicada
          </Link>
        </Secao>
      </>
    );

  return (
    <>
      {cabecalho}
      <MinhaEscala u={u} eu={u.voluntarioId} />
      <LembretesAparelho />
      <div className="border-t border-borda pt-8">
        <Link href="/escala" className="link">
          Ver a escala completa da equipe
        </Link>
      </div>
    </>
  );
}
