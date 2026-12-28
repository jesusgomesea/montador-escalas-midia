// Gerenciador de avisos: as programações da semana seguinte, que viram sugestão de escala.
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { exigirUsuario } from "@/lib/auth/servidor.ts";
import { pode } from "@/lib/auth/permissoes.ts";
import { lerSemana, listarSemanas } from "@/lib/dados/escala.ts";
import { listarQuadros } from "@/lib/dados/quadros-avisos.ts";
import { ehData, hoje, somarDias } from "@/lib/escala/datas.ts";
import { proximaSegunda, segundaDaSemana } from "@/lib/escala/avisos-semana.ts";
import { Topo } from "../topo";
import { PainelAvisos } from "./painel";

export const metadata: Metadata = { title: "Gerenciador de avisos · Mídia IBN Teresina" };

export default function PaginaAvisos({ searchParams }: PageProps<"/gerenciador-avisos">) {
  return (
    <main className="pagina">
      <Suspense fallback={<p className="apoio py-10">Carregando avisos…</p>}>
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
  // Semana aberta: a dos avisos pedidos, ou a seguinte ao dia dos avisos (padrão: hoje).
  const primeira = pedido?.itens.map((p) => p.data).sort()[0];
  const inicio = primeira ? segundaDaSemana(primeira) : proximaSegunda(base ?? hoje());
  // Semanas recentes e futuras, com os cultos, para saber o que já está na escala.
  const recentes = semanas.filter((s) => s.tipo !== "evento" && s.inicio && s.inicio >= somarDias(hoje(), -21));
  const docs = (await Promise.all(recentes.map((s) => lerSemana(s.id)))).flatMap((r) => (r ? [r.dados] : []));

  return (
    <>
      <Topo usuario={u} />
      <header className="cabecalho-pagina">
        <div className="flex max-w-2xl flex-col gap-3">
          <h1 className="titulo-pagina">Gerenciador de avisos</h1>
          <p className="apoio">
            Escreva as programações da semana ao lado de cada dia. O texto para o grupo sai pronto, e o que tem escala de mídia vira culto na escala.
          </p>
        </div>
      </header>
      <PainelAvisos
        quadros={quadros}
        inicioInicial={inicio}
        semanas={docs.map((s) => ({ id: s.id, inicio: s.inicio!, status: s.status, cultos: s.cultos.map((c) => ({ titulo: c.titulo, dia: c.dia })) }))}
      />
    </>
  );
}
