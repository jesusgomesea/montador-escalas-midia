// "Minha escala": o que um voluntário vê de si mesmo. Funções puras (testadas).
import type { SemanaDoc } from "./operacoes.ts";
import { dataNaSemana, somarDias } from "./datas.ts";

/** Último dia da semana/evento (ou undefined se não tem data). */
export function ultimoDia(s: Pick<SemanaDoc, "tipo" | "inicio" | "fim">): string | undefined {
  if (!s.inicio) return undefined;
  return s.tipo === "evento" ? (s.fim ?? s.inicio) : somarDias(s.inicio, 6);
}

/** Semanas/eventos que ainda interessam ao voluntário: não fechadas e que não acabaram. */
export function aindaValem<T extends Pick<SemanaDoc, "tipo" | "inicio" | "fim" | "status">>(semanas: T[], dia: string): T[] {
  return semanas.filter((s) => s.status !== "fechada" && (ultimoDia(s) ?? "9999-12-31") >= dia);
}

export type MinhaVaga = {
  semanaId: string;
  semanaTitulo: string;
  evento: boolean;
  cultoId: string;
  cultoTitulo: string;
  turno: string;
  dia: number;
  data?: string;
  vagaId: string;
  rotulo: string;
  funcaoId?: string;
  aprendiz?: true; // está nesta vaga em treinamento, acompanhando o titular
  acompanhanteId?: string; // titular: quem treina com ele nesta vaga
  colegas: { rotulo: string; pessoaId: string | null }[]; // as outras vagas do mesmo culto
};

/** Vagas em que o voluntário está nas escalas PUBLICADAS, em ordem de data. Cultos que já passaram ficam de fora. */
export function minhasVagas(semanas: SemanaDoc[], voluntarioId: string, dia: string): MinhaVaga[] {
  const lista: MinhaVaga[] = [];
  for (const s of semanas) {
    if (s.status !== "publicada") continue;
    for (const c of s.cultos) {
      const data = c.data ?? dataNaSemana(s.inicio, c.dia);
      if (data && data < dia) continue;
      for (const v of c.vagas) {
        const aprendiz = v.aprendizId === voluntarioId;
        if (v.pessoaId !== voluntarioId && !aprendiz) continue;
        lista.push({
          semanaId: s.id,
          semanaTitulo: s.titulo,
          evento: s.tipo === "evento",
          cultoId: c.id,
          cultoTitulo: c.titulo,
          turno: c.turno,
          dia: c.dia,
          ...(data ? { data } : {}),
          vagaId: v.id,
          rotulo: v.rotulo,
          ...(v.funcaoId ? { funcaoId: v.funcaoId } : {}),
          ...(aprendiz ? { aprendiz: true as const } : v.aprendizId ? { acompanhanteId: v.aprendizId } : {}),
          colegas: c.vagas.filter((x) => x !== v || aprendiz).map((x) => ({ rotulo: x.rotulo, pessoaId: x.pessoaId })),
        });
      }
    }
  }
  return lista.sort((a, b) => (a.data ?? "9999").localeCompare(b.data ?? "9999"));
}
