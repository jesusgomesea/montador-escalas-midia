// Checklist de cada função: o que fazer antes, durante e depois do culto. Funções puras (testadas).
export const MOMENTOS = ["antes", "durante", "depois"] as const;
export type Momento = (typeof MOMENTOS)[number];
export const nomeMomento: Record<Momento, string> = { antes: "Antes do culto", durante: "Durante o culto", depois: "Depois do culto" };
export type Checklist = Record<Momento, string[]>;

const MAX_ITENS = 20;
const MAX_LETRAS = 160;

/** Limpa o que veio da tela: um item por linha, sem vazios, repetidos nem marcadores ("- ", "• ", "1. "). */
export function limparChecklist(bruto: unknown): Checklist {
  const saida: Checklist = { antes: [], durante: [], depois: [] };
  for (const m of MOMENTOS) {
    const lista = (bruto as Record<string, unknown> | null)?.[m];
    if (!Array.isArray(lista)) continue;
    const itens = lista.map((x) => String(x).replace(/^\s*(?:[-•*]|\d+[.)])\s+/, "").trim().slice(0, MAX_LETRAS)).filter(Boolean);
    saida[m] = [...new Set(itens)];
    if (saida[m].length > MAX_ITENS) throw new Error(`Use no máximo ${MAX_ITENS} itens em "${nomeMomento[m]}"`);
  }
  return saida;
}

export const totalItens = (c: Checklist | undefined) => (c ? MOMENTOS.reduce((n, m) => n + c[m].length, 0) : 0);
