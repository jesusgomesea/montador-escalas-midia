// Dados da escala no Blobs.
//   voluntarios/<id>            um voluntário
//   semanas/<id>                a semana inteira (cultos, vagas, disponíveis) num JSON só
//   trocas/<semanaId>/<ts-id>   registro de cada troca
//   pedidos/<semanaId>/<id>     pedido de troca feito pelo voluntário
//   modelos/<id>                modelo de semana (cultos + vagas, sem pessoas)
//   confirmacoes/<semanaId>/<vagaId>  "confirmo que vi" do voluntário escalado na vaga
//   historico                   peso de cada voluntário no equilíbrio do sorteio
import { alterar, apagar, chaves, criar, gravar, ler, listar, novoId, salvar, type Registro } from "./armazem.ts";
import { fecharSemana, type Historico, type Pessoa, type Troca } from "../escala/sorteio.ts";
import { limparChecklist, type Checklist } from "../escala/checklist.ts";
import type { Contexto, SemanaDoc } from "../escala/operacoes.ts";
import { diferencaDias, ehData, somarDias } from "../escala/datas.ts";

// ───────────── Voluntários ─────────────

export type Voluntario = {
  id: string;
  nome: string;
  habilidades: string[]; // ids das funções que sabe fazer; vazio = faz qualquer função
  emTreinamento?: string[]; // ids das funções que está aprendendo (entra só acompanhado)
  diasHabituais?: number[]; // dias da semana em que costuma servir (0 = dom); vazio = não configurado
  indisponivel?: Indisponibilidade[]; // datas em que avisou que não pode servir
  telefone?: string; // só dígitos, com DDD (para o lembrete pelo WhatsApp)
  ativo: boolean;
  criadoEm: string;
};

export type Indisponibilidade = { data: string; motivo: string };

/** Limpa a lista de datas indisponíveis: datas válidas, sem repetir, em ordem, sem as que já passaram há mais de 30 dias. */
export function limparIndisponibilidade(lista: unknown, dia: string): Indisponibilidade[] {
  if (!Array.isArray(lista)) throw new Error("Lista de datas inválida");
  const vistas = new Map<string, Indisponibilidade>();
  for (const item of lista) {
    const data = (item as Indisponibilidade)?.data;
    if (!ehData(data) || data < somarDias(dia, -30)) continue;
    vistas.set(data, { data, motivo: String((item as Indisponibilidade).motivo ?? "").trim().slice(0, 120) });
  }
  if (vistas.size > 200) throw new Error("Datas demais de uma vez (máximo 200)");
  return [...vistas.values()].sort((a, b) => a.data.localeCompare(b.data));
}

/** Telefone do WhatsApp: só dígitos; aceita com ou sem o 55 do Brasil. Vazio = sem telefone. */
export function limparTelefone(bruto: string): string {
  const d = bruto.replace(/\D/g, "");
  if (!d) return "";
  const nacional = d.startsWith("55") && d.length >= 12 ? d.slice(2) : d;
  if (nacional.length < 10 || nacional.length > 11) throw new Error("Telefone inválido: use DDD + número (ex.: 86 99999-9999)");
  return nacional;
}

export async function atualizarVoluntario(
  id: string,
  m: { nome?: string; habilidades?: string[]; emTreinamento?: string[]; diasHabituais?: number[]; ativo?: boolean; indisponivel?: Indisponibilidade[]; telefone?: string },
): Promise<Voluntario> {
  if (m.diasHabituais && m.diasHabituais.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) throw new Error("Dia da semana inválido");
  const nome = m.nome?.trim().replace(/\s+/g, " ");
  if (m.nome !== undefined && !nome) throw new Error("Informe o nome do voluntário");
  if (nome) {
    const outros = (await listarVoluntarios()).filter((v) => v.id !== id);
    if (outros.some((v) => v.nome.toLocaleLowerCase("pt-BR") === nome.toLocaleLowerCase("pt-BR")))
      throw new Error(`"${nome}" já está cadastrado`);
  }
  return alterar<Voluntario>(`voluntarios/${id}`, (v) => ({
    ...v,
    nome: nome || v.nome,
    // Uma função é "sabe fazer" ou "está aprendendo", nunca as duas: vale a última marcação.
    habilidades: m.habilidades ? [...new Set(m.habilidades)] : v.habilidades.filter((h) => !m.emTreinamento?.includes(h)),
    emTreinamento: [...new Set(m.emTreinamento ?? v.emTreinamento ?? [])].filter((h) => !m.habilidades?.includes(h)),
    diasHabituais: m.diasHabituais ? [...new Set(m.diasHabituais)].sort() : v.diasHabituais,
    ativo: m.ativo ?? v.ativo,
    ...(m.indisponivel ? { indisponivel: m.indisponivel } : {}),
    ...(m.telefone !== undefined ? { telefone: m.telefone } : {}),
  }));
}

// ───────────── Funções (🖥️ Projeção, 📸 Fotos...) ─────────────

export type Funcao = { id: string; emoji: string; nome: string; criadoEm: string; checklist?: Checklist };

export async function listarFuncoes(): Promise<Funcao[]> {
  const todas = await listar<Funcao>("funcoes/");
  return todas.sort((a, b) => a.criadoEm.localeCompare(b.criadoEm));
}

function validarFuncao(emoji: string, nome: string) {
  if (!emoji.trim()) throw new Error("Informe o emoji da função (ex.: 🖥️)");
  if (!nome.trim()) throw new Error("Informe o nome da função (ex.: Projeção)");
  if ([...emoji.trim()].length > 8) throw new Error("O emoji deve ser curto (ex.: 🖥️ ou 🖥️/🎥)");
}

export async function criarFuncao(emoji: string, nome: string): Promise<Funcao> {
  validarFuncao(emoji, nome);
  const existentes = await listarFuncoes();
  if (existentes.some((f) => f.nome.toLocaleLowerCase("pt-BR") === nome.trim().toLocaleLowerCase("pt-BR")))
    throw new Error(`A função "${nome.trim()}" já existe`);
  const f: Funcao = { id: novoId(), emoji: emoji.trim(), nome: nome.trim(), criadoEm: new Date().toISOString() };
  await criar(`funcoes/${f.id}`, f);
  return f;
}

export async function atualizarFuncao(id: string, emoji: string, nome: string): Promise<Funcao> {
  validarFuncao(emoji, nome);
  return alterar<Funcao>(`funcoes/${id}`, (f) => ({ ...f, emoji: emoji.trim(), nome: nome.trim() }));
}

/** O que fazer antes, durante e depois do culto nesta função. */
export async function salvarChecklist(id: string, bruto: unknown): Promise<Funcao> {
  const checklist = limparChecklist(bruto);
  return alterar<Funcao>(`funcoes/${id}`, (f) => ({ ...f, checklist }));
}

/** Remove a função e tira ela das habilidades dos voluntários. Vagas já criadas mantêm o emoji. */
export async function removerFuncao(id: string): Promise<void> {
  for (const v of await listarVoluntarios())
    if (v.habilidades.includes(id) || v.emTreinamento?.includes(id))
      await atualizarVoluntario(v.id, { habilidades: v.habilidades.filter((h) => h !== id), emTreinamento: (v.emTreinamento ?? []).filter((h) => h !== id) });
  await apagar(`funcoes/${id}`);
}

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
  vs.map((v) => ({ id: v.id, nome: v.nome, habilidades: v.habilidades, ...(v.emTreinamento?.length ? { emTreinamento: v.emTreinamento } : {}) }));

/** Contexto do sorteio a partir do cadastro: quem está ativo, histórico, funções, dias habituais e datas indisponíveis. */
export function contextoEscala(voluntarios: Voluntario[], hist: Historico, funcoes: { id: string; emoji: string }[] = []): Contexto {
  return {
    pessoas: comoPessoas(voluntarios.filter((v) => v.ativo)),
    hist,
    funcoes,
    habituais: Object.fromEntries(voluntarios.map((v) => [v.id, v.diasHabituais ?? []])),
    indisponiveis: Object.fromEntries(voluntarios.map((v) => [v.id, (v.indisponivel ?? []).map((x) => x.data)])),
    novoId,
  };
}

// ───────────── Histórico ─────────────

export async function lerHistorico(): Promise<Historico> {
  return (await ler<Historico>("historico"))?.dados ?? {};
}

// ───────────── Semanas ─────────────

export type ResumoSemana = Pick<SemanaDoc, "id" | "tipo" | "titulo" | "referencia" | "inicio" | "fim" | "status" | "criadoEm" | "atualizadoEm"> & {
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
        tipo: s.tipo,
        titulo: s.titulo,
        referencia: s.referencia,
        inicio: s.inicio,
        fim: s.fim,
        status: s.status,
        criadoEm: s.criadoEm,
        atualizadoEm: s.atualizadoEm,
        cultos: s.cultos.length,
        vagas: vagas.length,
        preenchidas: vagas.filter((v) => v.pessoaId).length,
      };
    })
    // Mais recentes primeiro: pela data da escala quando houver, senão pela criação.
    .sort((a, b) => (b.inicio ?? b.criadoEm.slice(0, 10)).localeCompare(a.inicio ?? a.criadoEm.slice(0, 10)) || b.criadoEm.localeCompare(a.criadoEm));
}

export async function criarSemana(
  dados: {
    tipo?: "semana" | "evento";
    titulo: string;
    referencia: string;
    versiculo: string;
    inicio?: string;
    fim?: string;
    modeloId?: string;
  },
  criadaPor: string,
): Promise<SemanaDoc> {
  const evento = dados.tipo === "evento";
  const inicio = dados.inicio?.trim() || undefined;
  const fim = dados.fim?.trim() || undefined;
  if (inicio && !ehData(inicio)) throw new Error("Data de início inválida");
  if (evento) {
    if (!dados.titulo.trim()) throw new Error("Dê um nome ao evento (ex.: Conferência de Jovens)");
    if (!inicio || !fim || !ehData(fim)) throw new Error("Informe o primeiro e o último dia do evento");
    if (fim < inicio) throw new Error("O último dia não pode ser antes do primeiro");
    if (diferencaDias(inicio, fim) > 30) throw new Error("O evento pode ter no máximo 31 dias");
  }
  const nDias = evento ? diferencaDias(inicio!, fim!) + 1 : 7;

  const modelo = dados.modeloId ? (await ler<Modelo>(`modelos/${dados.modeloId}`))?.dados : undefined;
  const agora = new Date().toISOString();
  const s: SemanaDoc = {
    id: novoId(),
    ...(evento ? { tipo: "evento" as const, inicio, fim } : inicio ? { inicio } : {}),
    titulo: dados.titulo.trim() || "ESCALA DA SEMANA",
    referencia: dados.referencia.trim(),
    versiculo: dados.versiculo.trim(),
    evitarMesmoDia: true,
    status: "rascunho",
    criadaPor,
    criadoEm: agora,
    atualizadoEm: agora,
    cultos: (modelo?.cultos ?? []).map((c) => {
      // Num evento, o "dia" do modelo vira o N-ésimo dia do evento (limitado ao último).
      const dia = evento ? Math.min(c.dia, nDias - 1) : c.dia;
      return {
        id: novoId(),
        titulo: c.titulo,
        turno: c.turno,
        dia,
        ...(evento ? { data: somarDias(inicio!, dia) } : {}),
        disponiveis: [], // o líder marca um a um
        vagas: c.vagas.map((v) => ({ id: novoId(), ...vagaDoModelo(v), pessoaId: null, travada: false })),
      };
    }),
  };
  await criar(chaveSemana(s.id), s);
  return s;
}

/**
 * Cria a próxima semana com a mesma estrutura (cultos, vagas, travas desfeitas), sem pessoas
 * e sem disponíveis marcados. Se a original tem data, a cópia começa 7 dias depois.
 */
export async function duplicarSemana(origem: SemanaDoc, criadaPor: string): Promise<SemanaDoc> {
  const agora = new Date().toISOString();
  const deslocamento = origem.tipo === "evento" ? 0 : 7;
  const inicio = origem.inicio ? somarDias(origem.inicio, deslocamento) : undefined;
  const s: SemanaDoc = {
    ...structuredClone(origem),
    id: novoId(),
    ...(inicio ? { inicio } : {}),
    ...(origem.fim ? { fim: somarDias(origem.fim, deslocamento) } : {}),
    titulo: origem.tipo === "evento" ? `${origem.titulo} (cópia)` : origem.titulo,
    status: "rascunho",
    criadaPor,
    criadoEm: agora,
    atualizadoEm: agora,
    fechadaEm: undefined,
    cultos: origem.cultos.map((c) => ({
      ...c,
      id: novoId(),
      ...(c.data ? { data: somarDias(c.data, deslocamento) } : {}),
      disponiveis: [],
      vagas: c.vagas.map((v) => ({ ...v, id: novoId(), pessoaId: null, travada: false, aprendizId: undefined })),
    })),
  };
  delete s.fechadaEm;
  await criar(chaveSemana(s.id), s);
  return s;
}

/** Salva por cima só se ninguém mudou a semana desde a leitura (senão lança Conflito). */
export async function salvarSemana(s: SemanaDoc, etag: string): Promise<string> {
  return salvar(chaveSemana(s.id), { ...s, atualizadoEm: new Date().toISOString() }, etag);
}

export async function apagarSemana(id: string): Promise<void> {
  for (const k of [...(await chaves(`trocas/${id}/`)), ...(await chaves(`pedidos/${id}/`)), ...(await chaves(`confirmacoes/${id}/`))]) await apagar(k);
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

// ───────────── Pedidos de troca (o voluntário avisa que não pode; o líder atende) ─────────────

export type PedidoTroca = {
  id: string;
  semanaId: string;
  cultoId: string;
  vagaId: string;
  voluntarioId: string;
  motivo: string;
  status: "pendente" | "aceito" | "recusado" | "cancelado";
  criadoPor: string; // usuário
  criadoEm: string;
  resolvidoPor?: string;
  resolvidoEm?: string;
  substitutoId?: string | null; // quem entrou (aceito); null = ficou vaga sem ninguém
};

const chavePedido = (semanaId: string, id: string) => `pedidos/${semanaId}/${id}`;

export async function listarPedidos(semanaId?: string): Promise<PedidoTroca[]> {
  const todos = await listar<PedidoTroca>(semanaId ? `pedidos/${semanaId}/` : "pedidos/");
  return todos.sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
}

export async function criarPedido(
  p: Pick<PedidoTroca, "semanaId" | "cultoId" | "vagaId" | "voluntarioId" | "motivo" | "criadoPor">,
  // troca automática: o pedido já nasce atendido
  resolvido?: { resolvidoPor: string; substitutoId: string },
): Promise<PedidoTroca> {
  const abertos = await listarPedidos(p.semanaId);
  if (abertos.some((x) => x.status === "pendente" && x.vagaId === p.vagaId && x.voluntarioId === p.voluntarioId))
    throw new Error("Você já pediu troca desta vaga. Aguarde o líder.");
  const agora = new Date().toISOString();
  const novo: PedidoTroca = {
    ...p,
    motivo: p.motivo.trim().slice(0, 300),
    id: novoId(),
    status: resolvido ? "aceito" : "pendente",
    criadoEm: agora,
    ...(resolvido ? { ...resolvido, resolvidoEm: agora } : {}),
  };
  await criar(chavePedido(p.semanaId, novo.id), novo);
  return novo;
}

export async function resolverPedido(
  semanaId: string,
  id: string,
  m: Pick<PedidoTroca, "status" | "resolvidoPor"> & { substitutoId?: string | null },
): Promise<PedidoTroca> {
  return alterar<PedidoTroca>(chavePedido(semanaId, id), (p) => {
    if (p.status !== "pendente") throw new Error("Este pedido já foi resolvido.");
    return { ...p, ...m, resolvidoEm: new Date().toISOString() };
  });
}

// ───────────── Modelos de semana ─────────────

// Vagas do modelo: texto (modelos antigos) ou função + emoji.
type VagaModelo = string | { rotulo: string; funcaoId?: string };
const vagaDoModelo = (v: VagaModelo) => (typeof v === "string" ? { rotulo: v } : { rotulo: v.rotulo, ...(v.funcaoId ? { funcaoId: v.funcaoId } : {}) });

export type Modelo = {
  id: string;
  nome: string;
  cultos: { titulo: string; turno: string; dia: number; vagas: VagaModelo[] }[];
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
    cultos: s.cultos.map((c) => ({
      titulo: c.titulo,
      turno: c.turno,
      dia: c.dia,
      vagas: c.vagas.map((v) => ({ rotulo: v.rotulo, ...(v.funcaoId ? { funcaoId: v.funcaoId } : {}) })),
    })),
    criadoEm: new Date().toISOString(),
  };
  await criar(`modelos/${m.id}`, m);
  return m;
}

// ───────────── "Confirmo que vi" (o voluntário confirma que viu a escala) ─────────────
// Guardado fora da semana (uma chave por vaga) para não disputar o ETag com quem monta a escala.
// Só vale enquanto a mesma pessoa estiver na vaga: se houver troca, a confirmação some sozinha.

export type Confirmacao = { semanaId: string; vagaId: string; pessoaId: string; em: string };

export async function confirmarVaga(semanaId: string, vagaId: string, pessoaId: string): Promise<Confirmacao> {
  const c: Confirmacao = { semanaId, vagaId, pessoaId, em: new Date().toISOString() };
  await gravar(`confirmacoes/${semanaId}/${vagaId}`, c);
  return c;
}

export async function desfazerConfirmacao(semanaId: string, vagaId: string): Promise<void> {
  await apagar(`confirmacoes/${semanaId}/${vagaId}`);
}

/** Confirmações que ainda valem: chave "semanaId:vagaId" → confirmação (a pessoa ainda está na vaga). */
export async function confirmacoesValidas(semanas: SemanaDoc[]): Promise<Map<string, Confirmacao>> {
  const listas = await Promise.all(semanas.map((s) => listar<Confirmacao>(`confirmacoes/${s.id}/`)));
  const mapa = new Map<string, Confirmacao>();
  semanas.forEach((s, i) => {
    const naVaga = new Map(s.cultos.flatMap((c) => c.vagas.map((v) => [v.id, v.pessoaId] as const)));
    for (const c of listas[i]) if (naVaga.get(c.vagaId) === c.pessoaId) mapa.set(`${s.id}:${c.vagaId}`, c);
  });
  return mapa;
}
