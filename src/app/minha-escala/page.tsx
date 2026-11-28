// Tela do voluntário: as próprias escalas, quando pode servir e pedidos de troca.
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { exigirUsuario } from "@/lib/auth/servidor.ts";
import { pode } from "@/lib/auth/permissoes.ts";
import { Topo } from "../topo";
import { MinhaEscala } from "./conteudo";

export const metadata: Metadata = { title: "Minha escala · Mídia IBN Teresina" };

export default function PaginaMinhaEscala() {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-4 sm:px-6 lg:px-10">
      <Suspense fallback={<p className="text-sm text-suave">Carregando sua escala…</p>}>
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
      <div>
        <h1 className="text-3xl font-black tracking-tight">Olá, {u.nome.split(" ")[0]}</h1>
        <p className="text-sm text-suave">
          Sua escala no Ministério de Mídia ·{" "}
          <Link href="/conta" className="-my-2 inline-block py-2 font-semibold underline-offset-2 hover:text-marca hover:underline">
            Minha conta
          </Link>
        </p>
      </div>
    </>
  );

  if (!pode(u, "pessoal", "ver") || !u.voluntarioId)
    return (
      <>
        {cabecalho}
        <section className="cartao flex flex-col gap-2">
          <h2 className="text-xl font-black">Sua conta ainda não está ligada a um voluntário</h2>
          <p className="text-sm text-suave">Peça ao Admin para ligar sua conta ao seu nome no cadastro de voluntários. Enquanto isso, veja a escala publicada.</p>
          <Link href="/escala" className="botao-secundario self-start">
            Ver a escala publicada
          </Link>
        </section>
      </>
    );

  return (
    <>
      {cabecalho}
      <MinhaEscala u={u} eu={u.voluntarioId} />
      <Link href="/escala" className="botao-secundario self-start">
        Ver a escala completa da equipe →
      </Link>
    </>
  );
}
