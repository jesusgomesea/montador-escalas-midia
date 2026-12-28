// Relatório de participação: quantas vezes cada voluntário serviu num período. Funções puras (testadas).
import type { SemanaDoc } from "./operacoes.ts";
import { dataDoCulto } from "./operacoes.ts";

export type LinhaRelatorio = {
  id: string;
  nome: string;
  ativo: boolean;
  escalas: number; // vagas em escalas publicadas/fechadas dentro do período
  treinos: number; // vezes em que acompanhou uma vaga em treinamento no período
  disponivel: number; // cultos do período em que estava marcado como disponível
  porFuncao: { rotulo: string; n: number }[]; // da mais feita para a menos feita
  ultima?: string; // última data em que serviu (até hoje)
  proxima?: string; // próxima data em que vai servir (depois de hoje, em escala publicada)
  naoPodeProximas: number; // datas futuras em que avisou que não pode
};

type VoluntarioRel = { id: string; nome: string; ativo: boolean; indisponivel?: { data: string }[] };

/**
 * Conta só escalas publicadas ou fechadas (rascunho ainda pode mudar) e só cultos com data
 * (semanas sem "início" não entram, porque não dá para saber quando aconteceram).
 */
export function participacao(semanas: SemanaDoc[], voluntarios: VoluntarioRel[], de: string, ate: string, hoje: string): LinhaRelatorio[] {
  const linhas = new Map<string, LinhaRelatorio & { funcoes: Map<string, number> }>();
  for (const v of voluntarios)
    linhas.set(v.id, {
      id: v.id,
      nome: v.nome,
      ativo: v.ativo,
      escalas: 0,
      treinos: 0,
      disponivel: 0,
      porFuncao: [],
      naoPodeProximas: (v.indisponivel ?? []).filter((x) => x.data >= hoje).length,
      funcoes: new Map(),
    });

  for (const s of semanas) {
    if (s.status === "rascunho") continue;
    for (const c of s.cultos) {
      const data = dataDoCulto(s, c);
      if (!data) continue;
      for (const v of c.vagas) {
        const t = v.aprendizId ? linhas.get(v.aprendizId) : undefined;
        if (t && data >= de && data <= ate) t.treinos++;
        const l = v.pessoaId ? linhas.get(v.pessoaId) : undefined;
        if (!l) continue;
        if (data >= de && data <= ate) {
          l.escalas++;
          l.funcoes.set(v.rotulo, (l.funcoes.get(v.rotulo) ?? 0) + 1);
        }
        if (data <= hoje && (!l.ultima || data > l.ultima)) l.ultima = data;
        if (data > hoje && s.status === "publicada" && (!l.proxima || data < l.proxima)) l.proxima = data;
      }
      if (data >= de && data <= ate) for (const id of c.disponiveis) { const l = linhas.get(id); if (l) l.disponivel++; }
    }
  }

  return [...linhas.values()]
    .map(({ funcoes, ...l }) => ({ ...l, porFuncao: [...funcoes].map(([rotulo, n]) => ({ rotulo, n })).sort((a, b) => b.n - a.n) }))
    .sort((a, b) => Number(b.ativo) - Number(a.ativo) || b.escalas - a.escalas || a.nome.localeCompare(b.nome, "pt-BR"));
}
