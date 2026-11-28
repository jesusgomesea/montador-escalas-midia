// Datas como texto "AAAA-MM-DD" (sem fuso): o que importa é o dia do calendário, não a hora.
// As contas usam UTC por dentro para não "pular" dia por causa do fuso.

export const DIAS_CURTOS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] as const;
export const DIAS_LONGOS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"] as const;
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

const valida = /^\d{4}-\d{2}-\d{2}$/;
export const ehData = (s: unknown): s is string => typeof s === "string" && valida.test(s) && !isNaN(paraUTC(s));

function paraUTC(iso: string): number {
  const [a, m, d] = iso.split("-").map(Number);
  const t = Date.UTC(a, m - 1, d);
  const dt = new Date(t);
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? t : NaN;
}
const deUTC = (t: number) => new Date(t).toISOString().slice(0, 10);

export const somarDias = (iso: string, n: number) => deUTC(paraUTC(iso) + n * 86_400_000);
export const diaDaSemana = (iso: string) => new Date(paraUTC(iso)).getUTCDay();
export const diferencaDias = (de: string, ate: string) => Math.round((paraUTC(ate) - paraUTC(de)) / 86_400_000);

/** Todos os dias de início a fim (inclusive). Limite de 31 dias por segurança. */
export function diasEntre(inicio: string, fim: string): string[] {
  const n = diferencaDias(inicio, fim);
  if (n < 0) return [];
  return Array.from({ length: Math.min(n, 30) + 1 }, (_, i) => somarDias(inicio, i));
}

/** "07/12" */
export const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
/** "Dom 07/12" */
export const rotuloCurto = (iso: string) => `${DIAS_CURTOS[diaDaSemana(iso)]} ${ddmm(iso)}`;
/** "Domingo, 07/12" */
export const rotuloLongo = (iso: string) => `${DIAS_LONGOS[diaDaSemana(iso)]}, ${ddmm(iso)}`;

/** "12 a 14/12", "30/11 a 02/12", "07/12" */
export function periodo(inicio: string, fim?: string): string {
  if (!fim || fim === inicio) return ddmm(inicio);
  if (inicio.slice(0, 7) === fim.slice(0, 7)) return `${inicio.slice(8, 10)} a ${ddmm(fim)}`;
  return `${ddmm(inicio)} a ${ddmm(fim)}`;
}

/** "7 de dez." para títulos */
export const diaMes = (iso: string) => `${Number(iso.slice(8, 10))} de ${MESES[Number(iso.slice(5, 7)) - 1]}.`;

/** Hoje no fuso de Brasília (UTC−3), como AAAA-MM-DD. */
export const hoje = (agora = Date.now()) => deUTC(agora - 3 * 3_600_000).slice(0, 10);

/** Próximo domingo a partir de hoje (hoje, se já for domingo). */
export function proximoDomingo(base = hoje()): string {
  return somarDias(base, (7 - diaDaSemana(base)) % 7);
}

/**
 * Data de um culto da semana: o primeiro dia a partir do início da semana que cai no dia
 * da semana do culto (0 = domingo). Sem início definido, não há data.
 */
export function dataNaSemana(inicio: string | undefined, dia: number): string | undefined {
  if (!inicio || !ehData(inicio)) return undefined;
  return somarDias(inicio, (dia - diaDaSemana(inicio) + 7) % 7);
}
