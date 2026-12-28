// Quem ainda não confirmou que viu a escala, e quem recebe lembrete hoje. Funções puras (testadas).
import { dataDoCulto, DIAS, type SemanaDoc } from "./operacoes.ts";
import { diferencaDias, rotuloLongo } from "./datas.ts";

export type VagaPendente = { semanaId: string; vagaId: string; culto: string; dia: number; data?: string; turno: string; rotulo: string; funcaoId?: string };
export type Pendencia = { pessoaId: string; vagas: VagaPendente[] };
type Chaves = { has(chave: string): boolean }; // "semanaId:vagaId"

const NENHUMA: Chaves = new Set<string>();
const porData = (a: VagaPendente, b: VagaPendente) => (a.data ?? "9999").localeCompare(b.data ?? "9999");
const vaga = (s: SemanaDoc, c: SemanaDoc["cultos"][number], v: SemanaDoc["cultos"][number]["vagas"][number]): VagaPendente => {
  const data = dataDoCulto(s, c);
  return { semanaId: s.id, vagaId: v.id, culto: c.titulo, dia: c.dia, ...(data ? { data } : {}), turno: c.turno, rotulo: v.rotulo, ...(v.funcaoId ? { funcaoId: v.funcaoId } : {}) };
};

/** "Domingo, 13/12 · 19h" */
export const quandoEh = (v: Pick<VagaPendente, "data" | "dia" | "turno">) => [v.data ? rotuloLongo(v.data) : DIAS[v.dia], v.turno].filter(Boolean).join(" · ");

/**
 * Vagas publicadas, de hoje em diante, que a pessoa ainda não confirmou; uma linha por pessoa,
 * do culto mais próximo ao mais distante. Quem já pediu troca da vaga não entra: já respondeu.
 */
export function faltamConfirmar(semanas: SemanaDoc[], confirmadas: Chaves, dia: string, comPedido: Chaves = NENHUMA): Pendencia[] {
  const mapa = new Map<string, VagaPendente[]>();
  for (const s of semanas) {
    if (s.status !== "publicada") continue;
    for (const c of s.cultos)
      for (const v of c.vagas) {
        const p = vaga(s, c, v);
        const chave = `${s.id}:${v.id}`;
        if (!v.pessoaId || (p.data && p.data < dia) || confirmadas.has(chave) || comPedido.has(chave)) continue;
        mapa.set(v.pessoaId, [...(mapa.get(v.pessoaId) ?? []), p]);
      }
  }
  return [...mapa].map(([pessoaId, vagas]) => ({ pessoaId, vagas: vagas.sort(porData) })).sort((a, b) => porData(a.vagas[0], b.vagas[0]));
}

export type Lembrete = { pessoaId: string; titulo: string; texto: string };
const DIAS_PARA_CONFIRMAR = 3;

/**
 * Notificações do dia, no máximo uma por pessoa: quem serve amanhã (inclusive em treinamento) e
 * quem ainda não confirmou uma vaga dos próximos 3 dias.
 */
export function lembretesDoDia(semanas: SemanaDoc[], confirmadas: Chaves, dia: string, comPedido: Chaves = NENHUMA): Lembrete[] {
  const amanha = new Map<string, VagaPendente[]>();
  for (const s of semanas) {
    if (s.status !== "publicada") continue;
    for (const c of s.cultos)
      for (const v of c.vagas) {
        const p = vaga(s, c, v);
        if (!p.data || diferencaDias(dia, p.data) !== 1) continue;
        if (v.pessoaId && !comPedido.has(`${s.id}:${v.id}`)) amanha.set(v.pessoaId, [...(amanha.get(v.pessoaId) ?? []), p]);
        if (v.aprendizId) amanha.set(v.aprendizId, [...(amanha.get(v.aprendizId) ?? []), p]);
      }
  }
  const pendentes = new Map(
    faltamConfirmar(semanas, confirmadas, dia, comPedido)
      .map((p) => [p.pessoaId, p.vagas.filter((v) => v.data && diferencaDias(dia, v.data) <= DIAS_PARA_CONFIRMAR)] as const)
      .filter(([, vagas]) => vagas.length),
  );
  const lista = (vagas: VagaPendente[]) => vagas.map((v) => `${v.rotulo} ${v.culto} (${quandoEh(v)})`).join("; ");
  return [...new Set([...amanha.keys(), ...pendentes.keys()])].map((pessoaId) => {
    const a = amanha.get(pessoaId);
    const p = pendentes.get(pessoaId);
    if (!a) return { pessoaId, titulo: "Confirme que viu sua escala", texto: `${lista(p!)}. Toque para confirmar.` };
    return { pessoaId, titulo: "Você serve amanhã", texto: `${lista(a)}.${p ? " Falta confirmar que viu: toque para abrir." : ""}` };
  });
}
