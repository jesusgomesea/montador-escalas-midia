// Avisos da semana seguinte (as programações lidas no fim do último culto) e como eles viram
// sugestão de cultos para a escala. Funções puras: a tela e o servidor só guardam e mostram.
import { diaDaSemana, diferencaDias, ehData, somarDias } from "./datas.ts";
import type { Culto, Vaga } from "./sorteio.ts";

export type Programacao = {
  id: string;
  data: string; // AAAA-MM-DD
  texto: string; // "Quarta Profética", "EBD, ELCE, Escola de Batismo"...
  hora: string; // "19h30" ou ""
  escala: boolean; // precisa de escala de mídia → vira culto sugerido
};

const NOMES = ["DOMINGO", "SEGUNDA", "TERÇA", "QUARTA", "QUINTA", "SEXTA", "SÁBADO"] as const;
export const nomeDoDia = (data: string) => NOMES[diaDaSemana(data)];

/** Sem acento, maiúsculo e sem espaços repetidos: para comparar nomes de culto. */
export const normalizar = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();

/** "Quarta", "QUARTA-FEIRA", "qua", "Sáb" → 3; outra coisa → null. */
export function diaPorNome(palavra: string): number | null {
  const p = normalizar(palavra).slice(0, 3);
  if (p.length < 3) return null;
  const i = NOMES.findIndex((n) => normalizar(n).startsWith(p));
  return i < 0 ? null : i;
}

/** Programações que costumam ter mídia: já vêm marcadas (o líder desmarca se não for o caso). */
const COM_MIDIA = /CULTO|PROFETIC|CELEBRA|VIGILIA|CEIA|CONFERENCIA|CONGRESSO|CANTATA|CONCERTO|LOUVOR/;
export const sugerirEscala = (texto: string) => COM_MIDIA.test(normalizar(texto));

const HORA = /(?:\s*[-–—,(]?\s*(?:às|as)?\s*)\b(\d{1,2})(?:h(\d{2})?|:(\d{2}))\b\)?/i;

/** Separa a hora do texto ("Culto às 19h30" → "Culto", "19h30"). */
export function separarHora(bruto: string): { texto: string; hora: string } {
  const m = bruto.match(HORA);
  if (!m || Number(m[1]) > 23) return { texto: bruto.trim(), hora: "" };
  const min = m[2] ?? m[3];
  const hora = `${Number(m[1])}h${min && min !== "00" ? min : ""}`;
  const texto = (bruto.slice(0, m.index) + bruto.slice(m.index! + m[0].length)).replace(/[\s\-–—,:]+$/, "").trim();
  return { texto: texto || bruto.trim(), hora };
}

/** Primeira data com aquele dia da semana depois de `base`, e nunca antes de `minimo`. */
function proximaData(dia: number, base: string, minimo?: string): string {
  let d = minimo && minimo > base ? minimo : somarDias(base, 1);
  while (diaDaSemana(d) !== dia) d = somarDias(d, 1);
  return d;
}

/**
 * Lê o texto como se manda no WhatsApp:
 *   AVISOS:
 *   - QUARTA: Quarta Profética
 *   - DOMINGO: Culto da Família
 * Cada linha vira uma programação na próxima data daquele dia, depois de `base` (o dia em que
 * os avisos são dados) e na ordem do texto. Linhas sem dia da semana voltam em `ignoradas`.
 */
export function lerTextoAvisos(texto: string, base: string, novoId: () => string): { itens: Programacao[]; ignoradas: string[] } {
  const itens: Programacao[] = [];
  const ignoradas: string[] = [];
  let anterior: string | undefined;
  for (const linhaBruta of texto.split(/\r?\n/)) {
    const linha = linhaBruta.replace(/^[\s\-–—•*·>]+/, "").replace(/[*_~]/g, "").trim();
    if (!linha) continue;
    const m = linha.match(/^([\p{L}-]+)\s*(?:[:\-–—]\s*|\s+)(.+)$/u);
    const dia = m ? diaPorNome(m[1]) : null;
    if (!m || dia === null) {
      if (!/^avisos?\s*:?$/i.test(linha)) ignoradas.push(linha);
      continue;
    }
    const data = proximaData(dia, base, anterior);
    anterior = data;
    const { texto: t, hora } = separarHora(m[2]);
    itens.push({ id: novoId(), data, texto: t.slice(0, 120), hora, escala: sugerirEscala(t) });
  }
  return { itens, ignoradas };
}

/** Por data, mantendo a ordem em que foram escritas no mesmo dia. */
export const ordenar = (itens: Programacao[]) => [...itens].sort((a, b) => a.data.localeCompare(b.data));

/** O texto para mandar no grupo, no mesmo formato de sempre. */
export function textoDosAvisos(itens: Programacao[]): string {
  const linhas = ordenar(itens)
    .filter((p) => p.texto.trim())
    .map((p) => `- ${nomeDoDia(p.data)}: ${p.texto.trim()}${p.hora ? ` · ${p.hora}` : ""}`);
  return ["AVISOS:", ...linhas].join("\n\n");
}

export type Sugestao = { id: string; data: string; dia: number; titulo: string; turno: string; jaExiste: boolean };

/**
 * Programações com escala de mídia que caem na semana que começa em `inicio`, como cultos a
 * criar. `jaExiste`: a semana já tem um culto com o mesmo nome no mesmo dia.
 */
export function sugestoesParaSemana(itens: Programacao[], inicio: string | undefined, cultos: Pick<Culto, "titulo" | "dia">[]): Sugestao[] {
  if (!inicio || !ehData(inicio)) return [];
  const fim = somarDias(inicio, 6);
  const vistos = new Set<string>();
  return ordenar(itens)
    .filter((p) => p.escala && p.texto.trim() && p.data >= inicio && p.data <= fim)
    .flatMap((p) => {
      const chave = `${p.data}|${normalizar(p.texto)}`;
      if (vistos.has(chave)) return [];
      vistos.add(chave);
      const dia = diferencaDias(inicio, p.data);
      const jaExiste = cultos.some((c) => c.dia === dia && normalizar(c.titulo) === normalizar(p.texto));
      return [{ id: p.id, data: p.data, dia, titulo: p.texto.trim(), turno: p.hora, jaExiste }];
    });
}

/**
 * Vagas para um culto novo: copia as do culto mais recente com o mesmo nome; se não houver,
 * as do mais recente no mesmo dia da semana. `anteriores`: cultos do mais novo para o mais velho.
 */
export function vagasParecidas(titulo: string, dia: number, anteriores: Pick<Culto, "titulo" | "dia" | "vagas">[]): Pick<Vaga, "rotulo" | "funcaoId">[] {
  const nome = normalizar(titulo);
  const achado = anteriores.find((c) => c.vagas.length && normalizar(c.titulo) === nome) ?? anteriores.find((c) => c.vagas.length && c.dia === dia);
  return (achado?.vagas ?? []).map((v) => (v.funcaoId ? { rotulo: v.rotulo, funcaoId: v.funcaoId } : { rotulo: v.rotulo }));
}

/** Limpa o que vem da tela antes de gravar. */
export function limparProgramacoes(lista: unknown, novoId: () => string): Programacao[] {
  if (!Array.isArray(lista)) return [];
  return ordenar(
    lista
      .filter((p): p is Programacao => !!p && typeof p === "object" && ehData((p as Programacao).data) && typeof (p as Programacao).texto === "string")
      .map((p) => ({
        id: typeof p.id === "string" && /^[\w-]{1,40}$/.test(p.id) ? p.id : novoId(),
        data: p.data,
        texto: p.texto.replace(/\s+/g, " ").trim().slice(0, 120),
        hora: typeof p.hora === "string" ? p.hora.trim().slice(0, 12) : "",
        escala: !!p.escala,
      }))
      .filter((p) => p.texto)
      .slice(0, 40),
  );
}

/** Segunda-feira seguinte a `data` (os avisos dados no domingo valem de segunda a domingo). */
export function proximaSegunda(data: string): string {
  let d = somarDias(data, 1);
  while (diaDaSemana(d) !== 1) d = somarDias(d, 1);
  return d;
}

/** Segunda-feira da semana de `data` (ela mesma, se já for segunda). */
export const segundaDaSemana = (data: string) => somarDias(data, -((diaDaSemana(data) + 6) % 7));
