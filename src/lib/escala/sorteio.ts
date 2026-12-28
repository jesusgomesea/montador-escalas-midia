// Lógica do sorteio portada do app HTML (draw, pick, counts, redraw, cant, closeW, out).
// Funções puras: recebem os dados e devolvem uma cópia alterada. Não falam com banco
// nem com a tela, então rodam igual no servidor (troca automática) e no navegador.
import { periodo, rotuloLongo } from "./datas.ts";

export type Pessoa ={ id: string; nome: string; habilidades: string[]; emTreinamento?: string[] }; // emTreinamento: funções que está aprendendo
// funcaoId: função cadastrada da vaga (🖥️ Projeção...). Vagas antigas só têm o rótulo em texto.
export type Vaga = { id: string; rotulo: string; funcaoId?: string; pessoaId: string | null; travada: boolean; aprendizId?: string }; // aprendizId: quem acompanha, em treinamento
export type Culto = {
  id: string;
  titulo: string; // ex.: "Sábado - 2º dia de Assembleia" (cultos com o mesmo título são agrupados)
  turno: string; // ex.: "1º turno - 8h30" (vazio se não houver)
  dia: number; // regra de "mesmo dia": dia da semana (0 = dom) nas semanas; nº do dia nos eventos
  data?: string; // AAAA-MM-DD — nos eventos, o dia do evento em que o culto acontece
  vagas: Vaga[];
  disponiveis: string[]; // ids de quem PODE servir neste culto
};
export type Semana = {
  tipo?: "semana" | "evento"; // ausente = semana (escalas antigas)
  titulo: string; // nos eventos, o nome (ex.: "Conferência de Jovens")
  referencia: string;
  versiculo: string;
  inicio?: string; // AAAA-MM-DD — semana: primeiro dia; evento: primeiro dia
  fim?: string; // AAAA-MM-DD — só eventos
  evitarMesmoDia: boolean;
  cultos: Culto[];
};
export type Historico = Record<string, number>; // pessoaId -> peso acumulado
export type Troca = { cultoId: string; vagaId: string; saiu: string | null; entrou: string | null };
type Rand = () => number;

const clonar =<T>(x: T): T => structuredClone(x);

/** Está aprendendo a função desta vaga? */
export const aprende = (p: Pick<Pessoa, "emTreinamento">, vaga: Pick<Vaga, "funcaoId">) => !!vaga.funcaoId && !!p.emTreinamento?.includes(vaga.funcaoId);

/** Não pode assumir a vaga sozinho: está aprendendo esta função, ou ainda não domina nenhuma. */
export const precisaDeAlguem = (p: Pessoa, vaga: Pick<Vaga, "funcaoId">) => aprende(p, vaga) || (!!p.emTreinamento?.length && !p.habilidades.length);

/** A pessoa pode servir nesta vaga? Sem habilidades marcadas (e sem treinamento), faz qualquer função. */
export function faz(p: Pessoa, vaga: Pick<Vaga, "rotulo" | "funcaoId">): boolean {
  if (precisaDeAlguem(p, vaga)) return false;
  if (!p.habilidades.length) return true;
  return p.habilidades.some((h) => (vaga.funcaoId ? h === vaga.funcaoId : vaga.rotulo.includes(h)));
}

// Quantas escalas cada pessoa já tem (histórico + semana atual).
function contagem(semana: Semana, pessoas: Pessoa[], hist: Historico): Record<string, number> {
  const c: Record<string, number> = {};
  for (const p of pessoas) c[p.id] = hist[p.id] ?? 0;
  for (const cu of semana.cultos)
    for (const v of cu.vagas) if (v.pessoaId && v.pessoaId in c) c[v.pessoaId]++;
  return c;
}

// Escolhe a pessoa de menor pontuação para uma vaga. Muta "vaga" e "c".
function escolher(
  semana: Semana,
  culto: Culto,
  vaga: Vaga,
  pessoas: Map<string, Pessoa>,
  c: Record<string, number>,
  rand: Rand,
  evitar?: string | null,
): void {
  const noCulto = new Set(culto.vagas.flatMap((v) => [v !== vaga ? v.pessoaId : null, v.aprendizId]).filter(Boolean) as string[]);
  const noDia = new Set<string>();
  for (const o of semana.cultos)
    if (o !== culto && o.dia === culto.dia) for (const v of o.vagas) if (v.pessoaId) noDia.add(v.pessoaId);

  let pool = culto.disponiveis.filter((id) => pessoas.has(id) && !noCulto.has(id) && !precisaDeAlguem(pessoas.get(id)!, vaga));
  // Habilidades: quem marcou funções só entra nas vagas dessas funções (pelo id da função, ou,
  // nas vagas antigas de texto livre, pelo emoji no rótulo). Sem nada marcado = faz tudo.
  const qualificados = pool.filter((id) => faz(pessoas.get(id)!, vaga));
  if (qualificados.length) pool = qualificados; // se ninguém qualifica, cai para todos
  if (evitar && pool.length > 1) pool = pool.filter((id) => id !== evitar);

  let melhor: string | null = null;
  let menor = Infinity;
  for (const id of pool) {
    const pontos = (c[id] ?? 0) * 10 + (semana.evitarMesmoDia && noDia.has(id) ? 25 : 0) + rand() * 4;
    if (pontos < menor) {
      menor = pontos;
      melhor = id;
    }
  }
  vaga.pessoaId = melhor;
  if (melhor) c[melhor] = (c[melhor] ?? 0) + 1;
}

/**
 * Põe quem está em treinamento junto de alguém que já faz a função: no máximo um por vaga, só
 * quem marcou que pode, sem repetir a pessoa no culto (nem no dia, se a semana evitar) e
 * começando por quem treinou menos nesta escala. Vaga travada fica como o líder deixou.
 */
function acompanhar(s: Semana, pessoas: Map<string, Pessoa>, rand: Rand): void {
  const treinos: Record<string, number> = {};
  const presentes = (cu: Culto) => cu.vagas.flatMap((v) => [v.pessoaId, v.aprendizId]).filter(Boolean) as string[];
  for (const cu of s.cultos) for (const v of cu.vagas) if (v.aprendizId) treinos[v.aprendizId] = (treinos[v.aprendizId] ?? 0) + 1;
  for (const cu of s.cultos)
    for (const v of cu.vagas) {
      if (v.travada || !v.pessoaId || v.aprendizId) continue;
      const ocupados = new Set(s.cultos.filter((o) => o === cu || (s.evitarMesmoDia && o.dia === cu.dia)).flatMap(presentes));
      const [melhor] = cu.disponiveis
        .filter((id) => pessoas.has(id) && !ocupados.has(id) && aprende(pessoas.get(id)!, v))
        .map((id) => ({ id, pontos: (treinos[id] ?? 0) + rand() * 0.5 }))
        .sort((a, b) => a.pontos - b.pontos);
      if (!melhor) continue;
      v.aprendizId = melhor.id;
      treinos[melhor.id] = (treinos[melhor.id] ?? 0) + 1;
    }
}

const mapa = (pessoas: Pessoa[]) => new Map(pessoas.map((p) => [p.id, p]));

/** Sorteia todas as vagas não travadas. */
export function sortear(semana: Semana, pessoas: Pessoa[], hist: Historico, rand: Rand = Math.random): Semana {
  const s = clonar(semana);
  for (const cu of s.cultos) for (const v of cu.vagas) 
      if (!v.travada) {
        v.pessoaId = null;
        delete v.aprendizId;
      }
  const c = contagem(s, pessoas, hist);
  const m = mapa(pessoas);
  for (const cu of s.cultos) for (const v of cu.vagas) if (!v.travada) escolher(s, cu, v, m, c, rand);
  acompanhar(s, m, rand);
  return s;
}

/** 🎲 Refaz uma vaga só, evitando repetir quem estava nela. */
export function resortearVaga(
  semana: Semana, pessoas: Pessoa[], hist: Historico, cultoId: string, vagaId: string, rand: Rand = Math.random,
): { semana: Semana; troca: Troca } {
  const s = clonar(semana);
  const cu = s.cultos.find((x) => x.id === cultoId);
  const v = cu?.vagas.find((x) => x.id === vagaId);
  if (!cu || !v) throw new Error("Culto ou vaga não encontrado");
  const antes = v.pessoaId;
  v.pessoaId = null;
  v.travada = false;
  escolher(s, cu, v, mapa(pessoas), contagem(s, pessoas, hist), rand, antes);
  return { semana: s, troca: { cultoId, vagaId, saiu: antes, entrou: v.pessoaId } };
}

/**
 * "Alguém não pode?" — tira a pessoa dos cultos em que está escalada,
 * remove a disponibilidade dela nesses cultos e sorteia de novo só essas vagas.
 * Devolve as trocas para registrar no histórico (tabela Troca).
 */
export function removerPessoa(
  semana: Semana, pessoas: Pessoa[], hist: Historico, pessoaId: string, rand: Rand = Math.random,
): { semana: Semana; trocas: Troca[] } {
  const s = clonar(semana);
  const afetados = s.cultos.filter((cu) => cu.vagas.some((v) => v.pessoaId === pessoaId));
  const liberadas: { cu: Culto; v: Vaga }[] = [];
  for (const cu of afetados) {
    cu.disponiveis = cu.disponiveis.filter((id) => id !== pessoaId);
    for (const v of cu.vagas)
      if (v.pessoaId === pessoaId) {
        v.pessoaId = null;
        v.travada = false;
        liberadas.push({ cu, v });
      }
  }
  const c = contagem(s, pessoas, hist);
  const m = mapa(pessoas);
  const trocas: Troca[] = [];
  for (const { cu, v } of liberadas) {
    escolher(s, cu, v, m, c, rand);
    trocas.push({ cultoId: cu.id, vagaId: v.id, saiu: pessoaId, entrou: v.pessoaId });
  }
  return { semana: s, trocas };
}

/** "Fechar semana": peso antigo × 0,5 + escalas da semana. */
export function fecharSemana(semana: Semana, pessoas: Pessoa[], hist: Historico): Historico {
  const w: Record<string, number> = {};
  for (const cu of semana.cultos) for (const v of cu.vagas) if (v.pessoaId) w[v.pessoaId] = (w[v.pessoaId] ?? 0) + 1;
  const novo: Historico = {};
  for (const p of pessoas) novo[p.id] = (hist[p.id] ?? 0) * 0.5 + (w[p.id] ?? 0);
  return novo;
}

/** Texto no formato usado no grupo do WhatsApp. Eventos ganham o período e um título por dia. */
export function textoWhatsApp(semana: Semana, pessoas: Pessoa[]): string {
  const m = mapa(pessoas);
  const evento = semana.tipo === "evento" && !!semana.inicio;
  let t = `*${semana.titulo}*\n`;
  if (evento) t += `📅 ${periodo(semana.inicio!, semana.fim)}\n`;
  if (semana.referencia.trim()) t += `| ${semana.referencia.trim()}\n`;
  if (semana.versiculo.trim()) t += `“${semana.versiculo.trim()}”\n`;
  let ultimo: string | null = null;
  let ultimaData: string | undefined;
  for (const cu of semana.cultos) {
    let abriuDia = false;
    if (evento && cu.data && cu.data !== ultimaData) {
      if (!t.endsWith("\n\n")) t += "\n";
      t += `*━━ ${rotuloLongo(cu.data).toUpperCase()} ━━*\n`;
      ultimaData = cu.data;
      ultimo = null;
      abriuDia = true;
    }
    if (cu.titulo !== ultimo) {
      if (!abriuDia && !t.endsWith("\n\n")) t += "\n";
      t += cu.titulo + "\n";
      ultimo = cu.titulo;
    }
    if (cu.turno) t += "| " + cu.turno + "\n";
    for (const v of cu.vagas) t += `${v.rotulo}: ${v.pessoaId ? m.get(v.pessoaId)?.nome ?? "—" : "—"}${v.aprendizId ? ` + ${m.get(v.aprendizId)?.nome ?? "—"} (em treinamento)` : ""}\n`;
    if (cu.turno) t += "\n";
  }
  return t.trim();
}
