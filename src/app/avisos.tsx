"use client";
// Avisos do líder no painel: trocas automáticas e pedidos que precisam dele.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Aviso } from "@/lib/dados/avisos.ts";
import { marcarAvisosLidos } from "./avisos-actions";
import { Secao } from "./secao";

const quando = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Fortaleza" });

export function ListaAvisos({ avisos }: { avisos: Aviso[] }) {
  const router = useRouter();
  const [escondidos, setEscondidos] = useState<Set<string>>(new Set());
  const [pendente, iniciar] = useTransition();
  const visiveis = avisos.filter((a) => !escondidos.has(a.id));
  if (!visiveis.length) return null;

  const ver = (ids: string[]) => {
    setEscondidos((s) => new Set([...s, ...ids])); // some na hora
    iniciar(async () => {
      await marcarAvisosLidos(ids);
      router.refresh();
    });
  };

  return (
    <Secao
      id="avisos"
      larga
      titulo={
        <>
          Avisos{" "}
          <span className="font-semibold text-marca">
            {visiveis.length} novo{visiveis.length === 1 ? "" : "s"}
          </span>
        </>
      }
      acao={
        visiveis.length > 1 && (
          <button className="botao-texto" disabled={pendente} onClick={() => ver(visiveis.map((a) => a.id))}>
            Marcar todos como vistos
          </button>
        )
      }
    >
      <ul className="lista" aria-live="polite">
        {visiveis.map((a) => (
          <li key={a.id} className="flex flex-col gap-4 py-5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-10">
            <div className="max-w-2xl min-w-0">
              <p className="titulo-item">{a.titulo}</p>
              <p className="apoio mt-1">{a.texto}</p>
              <p className="mt-1 text-sm text-suave">{quando(a.criadoEm)}</p>
            </div>
            <div className="flex shrink-0 gap-3">
              <Link href={`/semanas/${a.semanaId}`} className={a.tipo === "pedido-troca" ? "botao" : "botao-secundario"} onClick={() => ver([a.id])}>
                {a.tipo === "pedido-troca" ? "Resolver" : "Abrir escala"}
              </Link>
              <button className="botao-secundario" disabled={pendente} onClick={() => ver([a.id])} aria-label={`Marcar como visto: ${a.titulo}`}>
                Visto
              </button>
            </div>
          </li>
        ))}
      </ul>
    </Secao>
  );
}
