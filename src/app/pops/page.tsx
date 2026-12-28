import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { exigirUsuario } from "@/lib/auth/servidor.ts";
import { pode } from "@/lib/auth/permissoes.ts";
import { listarPops } from "@/lib/dados/pops.ts";
import { Topo } from "../topo";
import { ListaPops } from "./lista";

export const metadata: Metadata = { title: "POPs · Mídia IBN Teresina" };

export default function PaginaPops() {
  return (
    <main className="pagina">
      <Suspense fallback={<p className="apoio py-10">Carregando…</p>}>
        <Conteudo />
      </Suspense>
    </main>
  );
}

async function Conteudo() {
  const u = await exigirUsuario();
  if (!pode(u, "pop", "ver")) redirect("/");
  return (
    <>
      <Topo usuario={u} />
      <header className="cabecalho-pagina">
        <div className="flex max-w-2xl flex-col gap-3">
          <h1 className="titulo-pagina">POPs</h1>
          <p className="apoio">O passo a passo de como a mídia trabalha. Aqui fica sempre a versão que está valendo.</p>
        </div>
      </header>
      <ListaPops inicial={await listarPops()} publica={pode(u, "pop", "publicar")} remove={pode(u, "pop", "remover")} />
    </>
  );
}
