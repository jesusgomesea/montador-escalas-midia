// Leitura do POP dentro do portal, sem baixar o arquivo.
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { exigirUsuario } from "@/lib/auth/servidor.ts";
import { pode } from "@/lib/auth/permissoes.ts";
import { lerPop } from "@/lib/dados/pops.ts";
import { Topo } from "../../topo";
import { LeitorPdf } from "./leitor";

export const metadata: Metadata = { title: "POP · Mídia IBN Teresina" };

export default function PaginaPop({ params }: PageProps<"/pops/[id]">) {
  return (
    <main className="pagina">
      <Suspense fallback={<p className="apoio py-10">Abrindo o POP…</p>}>
        <Conteudo params={params} />
      </Suspense>
    </main>
  );
}

async function Conteudo({ params }: { params: PageProps<"/pops/[id]">["params"] }) {
  const u = await exigirUsuario();
  if (!pode(u, "pop", "ver")) redirect("/");
  const pop = await lerPop((await params).id);
  if (pop?.tipo !== "pdf") redirect("/pops"); // removido, ou PowerPoint (só dá para baixar)
  return (
    <>
      <Topo usuario={u} />
      <header className="flex flex-col gap-3 pt-8 pb-6 sm:pt-10">
        <Link href="/pops" className="botao-texto self-start">
          ← Todos os POPs
        </Link>
        <h1 className="titulo-pagina break-words">{pop.titulo}</h1>
        <p className="apoio">{[pop.codigo, pop.versao && `Versão ${pop.versao}`].filter(Boolean).join(" · ")}</p>
      </header>
      <LeitorPdf key={pop.arquivoId} arquivo={`/pops/${pop.id}/arquivo`} titulo={pop.titulo} />
    </>
  );
}
