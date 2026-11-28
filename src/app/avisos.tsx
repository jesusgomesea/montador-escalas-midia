"use client";
// Avisos do líder no painel: trocas automáticas e pedidos que precisam dele.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Aviso } from "@/lib/dados/avisos.ts";
import { marcarAvisosLidos } from "./avisos-actions";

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
    <section id="avisos" className="cartao flex scroll-mt-24 flex-col gap-3 border-marca" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-black">
          🔔 Avisos <span className="text-sm font-bold text-marca">({visiveis.length} novo{visiveis.length === 1 ? "" : "s"})</span>
        </h2>
        {visiveis.length > 1 && (
          <button className="botao-secundario" disabled={pendente} onClick={() => ver(visiveis.map((a) => a.id))}>
            Marcar todos como vistos
          </button>
        )}
      </div>
      <ul className="flex flex-col gap-3">
        {visiveis.map((a) => (
          <li key={a.id} className="flex flex-col gap-2 border-t border-borda pt-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className={`font-bold ${a.tipo === "pedido-troca" ? "text-marca" : ""}`}>{a.titulo}</p>
              <p className="text-sm text-suave">{a.texto}</p>
              <p className="text-xs text-suave">{quando(a.criadoEm)}</p>
            </div>
            <div className="flex shrink-0 gap-2">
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
    </section>
  );
}
