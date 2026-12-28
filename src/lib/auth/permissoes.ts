// Papéis e permissões do portal. Cada papel é uma lista de "pode fazer X em Y".
// O padrão está aqui; o Admin pode ajustar o Líder e o Voluntário na tela Permissões
// (gravado em config/permissoes). O Admin tem sempre tudo, e só ele gerencia contas.

export const acoes = {
  usuario: ["ver", "criar", "editar", "bloquear"], // contas de acesso ao portal
  escala: ["ver", "editar", "sortear", "trocar", "publicar", "fechar", "apagar"],
  voluntario: ["ver", "criar", "editar", "remover"],
  modelo: ["ver", "criar", "editar", "remover"], // modelos de semana
  funcao: ["ver", "criar", "editar", "remover"], // funções das vagas (🖥️ Projeção, 📸 Fotos...)
  pessoal: ["ver", "disponibilidade", "troca"], // a própria escala de quem está ligado a um voluntário
  pop: ["ver", "publicar", "remover"], // procedimentos (POPs) do ministério
} as const;

export type Recurso = keyof typeof acoes;
export type Acao<R extends Recurso> = (typeof acoes)[R][number];
export type Permissoes = { [R in Recurso]?: readonly Acao<R>[] };

export const PAPEIS = ["admin", "lider", "voluntario"] as const;
export type Papel = (typeof PAPEIS)[number];
export const nomePapel: Record<Papel, string> = { admin: "Admin", lider: "Líder", voluntario: "Voluntário" };
export const resumoPapel: Record<Papel, string> = {
  admin: "Tudo, inclusive gerenciar contas e permissões.",
  lider: "Monta, sorteia, troca, publica e fecha a escala.",
  voluntario: "Vê a própria escala, marca quando pode servir e pede troca.",
};

/** Papéis que o Admin pode ajustar. */
export const PAPEIS_EDITAVEIS = ["lider", "voluntario"] as const satisfies readonly Papel[];
export type PapelEditavel = (typeof PAPEIS_EDITAVEIS)[number];
/**
 * Recursos que nunca saem do Admin. Hoje nenhum: o Admin pode liberar Contas para o Líder, e as
 * regras de src/lib/auth/contas.ts impedem que quem não é Admin crie, promova ou mexa em Admin.
 * A tela Permissões continua só do Admin (senão alguém daria tudo para si).
 */
export const SO_ADMIN: readonly Recurso[] = [];

export const padrao: Record<Papel, Permissoes> = {
  admin: acoes,
  // Líder: monta, sorteia, troca, publica e fecha; cadastra voluntários.
  // Não apaga escala, não remove voluntário, não mexe nas funções e não gerencia contas.
  lider: {
    escala: ["ver", "editar", "sortear", "trocar", "publicar", "fechar"],
    voluntario: ["ver", "criar", "editar"],
    modelo: ["ver", "criar"],
    funcao: ["ver"],
    pessoal: ["ver", "disponibilidade", "troca"],
    pop: ["ver"],
  },
  // Voluntário: a própria escala e a leitura dos POPs.
  voluntario: {
    pessoal: ["ver", "disponibilidade", "troca"],
    pop: ["ver"],
  },
};

/** Textos da tela Permissões. */
export const nomeRecurso: Record<Recurso, string> = {
  usuario: "Contas",
  escala: "Escalas e eventos",
  voluntario: "Cadastro de voluntários",
  modelo: "Modelos de semana",
  funcao: "Funções",
  pessoal: "Minha escala",
  pop: "POPs",
};
export const nomeAcao: { [R in Recurso]: Record<Acao<R>, string> } = {
  usuario: { ver: "Ver contas", criar: "Criar contas", editar: "Mudar papel e senha", bloquear: "Bloquear contas" },
  escala: {
    ver: "Ver todas as escalas (inclusive rascunhos)",
    editar: "Criar e montar (cultos, vagas, disponíveis)",
    sortear: "Sortear e 🎲 refazer vaga",
    trocar: "Fazer trocas e atender pedidos de troca",
    publicar: "Publicar",
    fechar: "Fechar semana",
    apagar: "Apagar",
  },
  voluntario: { ver: "Ver o cadastro", criar: "Cadastrar", editar: "Editar (funções, dias, ativo)", remover: "Remover" },
  modelo: { ver: "Ver modelos", criar: "Salvar modelo", editar: "Editar modelo", remover: "Remover modelo" },
  funcao: { ver: "Ver funções", criar: "Criar função", editar: "Editar função", remover: "Remover função" },
  pessoal: {
    ver: "Ver as próprias escalas",
    disponibilidade: "Marcar em quais cultos pode servir",
    troca: "Pedir troca quando não puder",
  },
  pop: { ver: "Ler os POPs", publicar: "Publicar e atualizar", remover: "Remover" },
};

export const RECURSOS = Object.keys(acoes) as Recurso[];

/**
 * Limpa permissões vindas de fora (gravadas pelo Admin): só ações que existem, nada de
 * "Contas" e, se o papel faz qualquer coisa num recurso, também pode "ver" esse recurso.
 */
export function normalizarPermissoes(bruto: unknown): Permissoes {
  const saida: Record<string, string[]> = {};
  if (!bruto || typeof bruto !== "object") return saida as Permissoes;
  for (const r of RECURSOS) {
    if (SO_ADMIN.includes(r)) continue;
    const lista = (bruto as Record<string, unknown>)[r];
    if (!Array.isArray(lista)) continue;
    const validas = (acoes[r] as readonly string[]).filter((a) => lista.includes(a));
    if (validas.length && !validas.includes("ver")) validas.unshift("ver");
    if (validas.length) saida[r] = validas;
  }
  return saida as Permissoes;
}

export type ConfigPermissoes = Partial<Record<PapelEditavel, Permissoes>>;

/**
 * Um ajuste gravado antes de um recurso existir não diz nada sobre ele: nesse caso vale o padrão
 * (senão a novidade nasceria escondida). `recursos` é a lista que existia quando o Admin salvou;
 * os ajustes antigos não têm essa lista e são de antes dos POPs.
 */
export function completarConfig(papeis: ConfigPermissoes, recursos: readonly string[] = RECURSOS.filter((r) => r !== "pop")): ConfigPermissoes {
  const novos = RECURSOS.filter((r) => !recursos.includes(r));
  const saida: ConfigPermissoes = { ...papeis };
  for (const p of PAPEIS_EDITAVEIS) {
    const ajustado = papeis[p];
    if (ajustado) saida[p] = { ...Object.fromEntries(novos.map((r) => [r, padrao[p][r] ?? []])), ...ajustado };
  }
  return saida;
}

/** Permissões efetivas de um papel, aplicando o que o Admin ajustou. */
export function permissoesDe(papel: Papel, config?: ConfigPermissoes | null): Permissoes {
  if (papel === "admin") return acoes;
  const ajustado = config?.[papel];
  return ajustado ? normalizarPermissoes(ajustado) : padrao[papel];
}

/** pode("lider", ...) usa o padrão; pode(usuarioDaSessao, ...) usa as permissões já carregadas. */
export function pode<R extends Recurso>(quem: Papel | { permissoes: Permissoes }, recurso: R, acao: Acao<R>): boolean {
  const p = typeof quem === "string" ? padrao[quem] : quem.permissoes;
  const lista = p[recurso] as readonly string[] | undefined;
  return !!lista?.includes(acao);
}
