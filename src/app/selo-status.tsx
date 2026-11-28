import type { StatusSemana } from "@/lib/escala/operacoes.ts";

const estilos: Record<StatusSemana, [string, string]> = {
  rascunho: ["Rascunho", "border-borda opacity-80"],
  publicada: ["Publicada", "border-marca text-marca"],
  fechada: ["Fechada", "border-texto/40 opacity-60"],
};

export function SeloStatus({ status }: { status: StatusSemana }) {
  const [texto, classe] = estilos[status];
  return <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-bold ${classe}`}>{texto}</span>;
}
