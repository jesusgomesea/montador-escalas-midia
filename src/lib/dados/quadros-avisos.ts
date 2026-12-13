// Gerenciador de avisos: cada "quadro" é a lista de programações anunciadas num dia
// (normalmente no último culto da semana), para a semana seguinte.
//   quadros-avisos/<id>   { base, itens: Programacao[] }
import { apagar, gravar, ler, listar, novoId } from "./armazem.ts";
import { contextoEscala, lerSemana, listarFuncoes, listarSemanas } from "./escala.ts";
import { ehData, somarDias } from "../escala/datas.ts";
import { limparProgramacoes, sugestoesParaSemana, vagasParecidas, type Programacao } from "../escala/avisos-semana.ts";
import { aplicarOperacao, type SemanaDoc } from "../escala/operacoes.ts";

export type QuadroAvisos = {
  id: string;
  base: string; // dia em que os avisos são dados
  itens: Programacao[];
  criadoPor: string;
  criadoEm: string;
  atualizadoEm: string;
};

const chave = (id: string) => `quadros-avisos/${id}`;

/** Mais recentes primeiro (pelo dia dos avisos). */
export async function listarQuadros(): Promise<QuadroAvisos[]> {
  const todos = await listar<QuadroAvisos>("quadros-avisos/");
  return todos.sort((a, b) => b.base.localeCompare(a.base) || b.atualizadoEm.localeCompare(a.atualizadoEm));
}

export async function lerQuadro(id: string): Promise<QuadroAvisos | null> {
  return (await ler<QuadroAvisos>(chave(id)))?.dados ?? null;
}

export async function salvarQuadro(entrada: { id?: string; base: string; itens: unknown }, usuario: string): Promise<QuadroAvisos> {
  if (!ehData(entrada.base)) throw new Error("Informe o dia em que os avisos são dados.");
  const itens = limparProgramacoes(entrada.itens, novoId);
  if (!itens.length) throw new Error("Adicione pelo menos uma programação.");
  const atual = entrada.id ? await lerQuadro(entrada.id) : null;
  const agora = new Date().toISOString();
  const q: QuadroAvisos = {
    id: atual?.id ?? novoId(),
    base: entrada.base,
    itens,
    criadoPor: atual?.criadoPor ?? usuario,
    criadoEm: atual?.criadoEm ?? agora,
    atualizadoEm: agora,
  };
  await gravar(chave(q.id), q);
  return q;
}

export async function apagarQuadro(id: string): Promise<void> {
  await apagar(chave(id));
}

/** Programações de todos os quadros entre duas datas (o quadro mais novo vale mais). */
export async function programacoesEntre(de: string, ate: string): Promise<Programacao[]> {
  const quadros = await listarQuadros();
  return quadros.flatMap((q) => q.itens).filter((p) => p.data >= de && p.data <= ate);
}

/**
 * Cria na semana os cultos sugeridos pelos avisos (todos, ou só `ids`), com as vagas do culto
 * parecido mais recente. Não salva: devolve a semana alterada.
 */
export async function aplicarAvisos(s: SemanaDoc, ids?: string[]): Promise<{ semana: SemanaDoc; criados: number }> {
  if (s.tipo === "evento" || !s.inicio) return { semana: s, criados: 0 };
  const programacoes = await programacoesEntre(s.inicio, somarDias(s.inicio, 6));
  const sugestoes = sugestoesParaSemana(programacoes, s.inicio, s.cultos).filter((x) => !x.jaExiste && (!ids || ids.includes(x.id)));
  if (!sugestoes.length) return { semana: s, criados: 0 };

  // Cultos anteriores, do mais novo para o mais velho, para copiar as vagas.
  const resumos = (await listarSemanas()).filter((r) => r.id !== s.id && r.tipo !== "evento").slice(0, 8);
  const anteriores = (await Promise.all(resumos.map((r) => lerSemana(r.id)))).flatMap((r) => r?.dados.cultos ?? []);
  const ctx = contextoEscala([], {}, await listarFuncoes());

  let semana = s;
  for (const sug of sugestoes) {
    semana = aplicarOperacao(semana, { tipo: "addCulto", titulo: sug.titulo, turno: sug.turno, dia: sug.dia }, ctx).semana;
    const cultoId = semana.cultos.at(-1)!.id;
    for (const v of vagasParecidas(sug.titulo, sug.dia, anteriores))
      semana = aplicarOperacao(semana, { tipo: "addVaga", cultoId, ...(v.funcaoId ? { funcaoId: v.funcaoId } : { rotulo: v.rotulo }) }, ctx).semana;
  }
  // Cultos em ordem de dia da semana (domingo primeiro), mantendo a ordem dentro do dia.
  semana = { ...semana, cultos: [...semana.cultos].sort((a, b) => a.dia - b.dia) };
  return { semana, criados: sugestoes.length };
}
