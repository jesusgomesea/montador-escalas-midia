// Dados da escala no Blobs.
//   voluntarios/<id>            um voluntário
//   semanas/<id>                a semana inteira (cultos, vagas, disponíveis) num JSON só
//   trocas/<semanaId>/<ts-id>   registro de cada troca
//   modelos/<id>                modelo de semana (cultos + vagas, sem pessoas)
//   historico                   peso de cada voluntário no equilíbrio do sorteio
import { alterar, apagar, chaves, criar, gravar, ler, listar, novoId, salvar, type Registro } from "./armazem.ts";
import { fecharSemana, type Historico, type Pessoa, type Troca } from "../escala/sorteio.ts";
import type { SemanaDoc } from "../escala/operacoes.ts";

// ───────────── Voluntários ─────────────

export type Voluntario = {
  id: string;
  nome: string;
  habilidades: string[]; // emojis; vazio = faz tudo (tela própria virá depois)
  ativo: boolean;
  criadoEm: string;
};

export async function listarVoluntarios(): Promise<Voluntario[]> {
  const todos = await listar<Voluntario>("voluntarios/");
  return todos.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

export async function criarVoluntario(nome: string): Promise<Voluntario> {
  const limpo = nome.trim().replace(/\s+/g, " ");
  if (!limpo) throw new Error("Informe o nome do voluntário");
  const existentes = await listarVoluntarios();
  if (existentes.some((v) => v.nome.toLocaleLowerCase("pt-BR") === limpo.toLocaleLowerCase("pt-BR")))
    throw new Error(`"${limpo}" já está cadastrado`);
  const v: Voluntario = { id: novoId(), nome: limpo, habilidades: [], ativo: true, criadoEm: new Date().toISOString() };
  await criar(`voluntarios/${v.id}`, v);
  return v;
}

/** Voluntários no formato do sorteio. */
export const comoPessoas = (vs: Voluntario[]): Pessoa[] =>
  vs.map((v) => ({ id: v.id, nome: v.nome, habilidades: v.habilidades }));

// ───────────── Histórico ─────────────

export async function lerHistorico(): Promise<Historico> {
  return (await ler<Historico>("historico"))?.dados ?? {};
}

// ───────────── Semanas ─────────────

export type ResumoSemana = Pick<SemanaDoc, "id" | "titulo" | "referencia" | "status" | "criadoEm" | "atualizadoEm"> & {
  cultos: number;
  vagas: number;
  preenchidas: number;
};

const chaveSemana = (id: string) => `semanas/${id}`;

export async function lerSemana(id: string): Promise<Registro<SemanaDoc> | null> {
  return ler<SemanaDoc>(chaveSemana(id));
}

export async function listarSemanas(): Promise<ResumoSemana[]> {
  const todas = await listar<SemanaDoc>("semanas/");
  return todas
    .map((s) => {
      const vagas = s.cultos.flatMap((c) => c.vagas);
      return {
        id: s.id,
        titulo: s.titulo,
        referencia: s.referencia,
        status: s.status,
        criadoEm: s.criadoEm,
        atualizadoEm: s.atualizadoEm,
        cultos: s.cultos.length,
        vagas: vagas.length,
        preenchidas: vagas.filter((v) => v.pessoaId).length,
      };
    })
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
}

export async function criarSemana(
  dados: { titulo: string; referencia: string; versiculo: string; modeloId?: string },
  criadaPor: string,
): Promise<SemanaDoc> {
  const modelo = dados.modeloId ? (await ler<Modelo>(`modelos/${dados.modeloId}`))?.dados : undefined;
  const agora = new Date().toISOString();
  const s: SemanaDoc = {
    id: novoId(),
    titulo: dados.titulo.trim() || "ESCALA DA SEMANA",
    referencia: dados.referencia.trim(),
    versiculo: dados.versiculo.trim(),
    evitarMesmoDia: true,
    status: "rascunho",
    criadaPor,
    criadoEm: agora,
    atualizadoEm: agora,
    cultos: (modelo?.cultos ?? []).map((c) => ({
      id: novoId(),
      titulo: c.titulo,
      turno: c.turno,
      dia: c.dia,
      disponiveis: [], // o líder marca um a um
      vagas: c.vagas.map((rotulo) => ({ id: novoId(), rotulo, pessoaId: null, travada: false })),
    })),
  };
  await criar(chaveSemana(s.id), s);
  return s;
}

/** Salva por cima só se ninguém mudou a semana desde a leitura (senão lança Conflito). */
export async function salvarSemana(s: SemanaDoc, etag: string): Promise<string> {
  return salvar(chaveSemana(s.id), { ...s, atualizadoEm: new Date().toISOString() }, etag);
}

export async function apagarSemana(id: string): Promise<void> {
  for (const k of await chaves(`trocas/${id}/`)) await apagar(k);
  await apagar(chaveSemana(id));
}

/**
 * Fecha a semana: marca como fechada (com o ETag, para não atropelar ninguém) e
 * atualiza o histórico do sorteio (peso antigo × 0,5 + escalas desta semana).
 */
export async function fecharSemanaEAtualizarHistorico(s: SemanaDoc, etag: string, pessoas: Pessoa[]): Promise<string> {
  const fechada: SemanaDoc = { ...s, status: "fechada", fechadaEm: new Date().toISOString() };
  const novoEtag = await salvarSemana(fechada, etag);
  if (!(await criar<Historico>("historico", fecharSemana(s, pessoas, {}))))
    await alterar<Historico>("historico", (h) => fecharSemana(s, pessoas, h));
  return novoEtag;
}

// ───────────── Trocas ─────────────

export type RegistroTroca = Troca & { id: string; semanaId: string; feitaPor: string; criadoEm: string };

export async function registrarTrocas(semanaId: string, trocas: Troca[], feitaPor: string): Promise<void> {
  const agora = new Date();
  await Promise.all(
    trocas.map((t, i) => {
      const r: RegistroTroca = { ...t, id: novoId(), semanaId, feitaPor, criadoEm: agora.toISOString() };
      return gravar(`trocas/${semanaId}/${agora.getTime()}-${i}-${r.id}`, r);
    }),
  );
}

export async function listarTrocas(semanaId: string): Promise<RegistroTroca[]> {
  const todas = await listar<RegistroTroca>(`trocas/${semanaId}/`);
  return todas.sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
}

// ───────────── Modelos de semana ─────────────

export type Modelo = {
  id: string;
  nome: string;
  cultos: { titulo: string; turno: string; dia: number; vagas: string[] }[];
  criadoEm: string;
};

export async function listarModelos(): Promise<Modelo[]> {
  const todos = await listar<Modelo>("modelos/");
  return todos.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

export async function salvarComoModelo(nome: string, s: SemanaDoc): Promise<Modelo> {
  if (!nome.trim()) throw new Error("Dê um nome ao modelo");
  const m: Modelo = {
    id: novoId(),
    nome: nome.trim(),
    cultos: s.cultos.map((c) => ({ titulo: c.titulo, turno: c.turno, dia: c.dia, vagas: c.vagas.map((v) => v.rotulo) })),
    criadoEm: new Date().toISOString(),
  };
  await criar(`modelos/${m.id}`, m);
  return m;
}
