// Gerenciador de avisos: as programações da semana seguinte, que viram sugestão de escala.
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { exigirUsuario } from "@/lib/auth/servidor.ts";
import { pode } from "@/lib/auth/permissoes.ts";
import { lerSemana, listarSemanas } from "@/lib/dados/escala.ts";
import { listarQuadros } from "@/lib/dados/quadros-avisos.ts";
import { ehData, hoje, somarDias } from "@/lib/escala/datas.ts";
import { Topo } from "../topo";
import { PainelAvisos } from "./painel";

export const metadata: Metadata = { title: "Gerenciador de avisos · Mídia IBN Teresina" };

export default function PaginaAvisos({ searchParams }: PageProps<"/gerenciador-avisos">) {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 px-4 py-4 sm:px-6 lg:px-10">
      <Suspense fallback={<p className="text-sm text-suave">Carregando avisos…</p>}>
        <Conteudo searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Conteudo({ searchParams }: { searchParams: PageProps<"/gerenciador-avisos">["searchParams"] }) {
  const u = await exigirUsuario();
  if (!pode(u, "escala", "editar")) redirect(u.voluntarioId ? "/minha-escala" : "/");
  const sp = await searchParams;
  const [quadros, semanas] = await Promise.all([listarQuadros(), listarSemanas()]);
  const pedido = typeof sp.id === "string" ? quadros.find((q) => q.id === sp.id) : undefined;
  const base = typeof sp.base === "string" && ehData(sp.base) ? sp.base : undefined;
  // Semanas recentes e futuras, com os cultos, para saber o que já está na escala.
  const recentes = semanas.filter((s) => s.tipo !== "evento" && s.inicio && s.inicio >= somarDias(hoje(), -21));
  const docs = (await Promise.all(recentes.map((s) => lerSemana(s.id)))).flatMap((r) => (r ? [r.dados] : []));

  return (
    <>
      <Topo usuario={u} />
      <div>
        <h1 className="text-3xl font-black">Gerenciador de avisos</h1>
        <p className="text-sm text-suave">
          As programações da semana seguinte, como são anunciadas no último culto. As que têm escala de mídia já viram sugestão de cultos para montar a escala.
        </p>
      </div>
      <PainelAvisos
        quadros={quadros}
        inicial={pedido ?? (base ? null : quadros[0] ?? null)}
        baseNova={base ?? hoje()}
        semanas={docs.map((s) => ({ id: s.id, inicio: s.inicio!, status: s.status, cultos: s.cultos.map((c) => ({ titulo: c.titulo, dia: c.dia })) }))}
      />
    </>
  );
}
