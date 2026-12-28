import type { StatusSemana } from "@/lib/escala/operacoes.ts";

// Rascunho = contorno (falta terminar), Publicada = cheio (valendo), Fechada = apagado (histórico).
const estilos: Record<StatusSemana, [string, string]> = {
  rascunho: ["Rascunho", "border border-contorno"],
  publicada: ["Publicada", "bg-texto"],
  fechada: ["Fechada", "bg-borda"],
};

export function SeloStatus({ status }: { status: StatusSemana }) {
  const [texto, ponto] = estilos[status];
  return (
    <span className={`inline-flex shrink-0 items-center gap-2 text-sm font-semibold ${status === "publicada" ? "" : "text-suave"}`}>
      <span className={`size-2.5 rounded-full ${ponto}`} aria-hidden="true" />
      {texto}
    </span>
  );
}
