// Papéis e permissões do portal. Cada papel é uma lista de "pode fazer X em Y".
// Para mudar o que o líder pode, basta editar a lista dele aqui.

export const acoes = {
  usuario: ["ver", "criar", "editar", "bloquear"], // contas de acesso ao portal
  escala: ["ver", "editar", "sortear", "trocar", "publicar", "fechar", "apagar"],
  voluntario: ["ver", "criar", "editar", "remover"],
  modelo: ["ver", "criar", "editar", "remover"], // modelos de semana
  funcao: ["ver", "criar", "editar", "remover"], // funções das vagas (🖥️ Projeção, 📸 Fotos...)
} as const;

export type Recurso = keyof typeof acoes;
export type Acao<R extends Recurso> = (typeof acoes)[R][number];
type Permissoes = { [R in Recurso]?: readonly Acao<R>[] };

export const papeis = {
  // Admin: tudo, inclusive criar/bloquear contas e definir papéis.
  admin: acoes,
  // Líder: monta, sorteia, troca, publica e fecha a semana; cadastra voluntários.
  // Não apaga escala, não remove voluntário, não mexe nas funções e não gerencia contas.
  lider: {
    escala: ["ver", "editar", "sortear", "trocar", "publicar", "fechar"],
    voluntario: ["ver", "criar", "editar"],
    modelo: ["ver", "criar"],
    funcao: ["ver"],
  },
  // Futuro, quando o voluntário tiver acesso: voluntario: { escala: ["ver"] },
} satisfies Record<string, Permissoes>;

export type Papel = keyof typeof papeis;
export const PAPEIS = Object.keys(papeis) as Papel[];
export const nomePapel: Record<Papel, string> = { admin: "Admin", lider: "Líder" };

export function pode<R extends Recurso>(papel: Papel, recurso: R, acao: Acao<R>): boolean {
  const lista = (papeis[papel] as Permissoes)[recurso] as readonly string[] | undefined;
  return !!lista?.includes(acao);
}
