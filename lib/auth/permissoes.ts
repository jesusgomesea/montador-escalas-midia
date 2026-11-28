// Papéis e permissões do portal. Cada papel é uma lista de "pode fazer X em Y".
// Para mudar o que o líder pode, basta editar a lista dele aqui.
import { createAccessControl } from "better-auth/plugins/access";
import { defaultStatements, adminAc } from "better-auth/plugins/admin/access";

export const acoes = {
  ...defaultStatements, // user/session: gestão de contas (vem do plugin admin)
  escala: ["ver", "editar", "sortear", "trocar", "publicar", "fechar", "apagar"],
  voluntario: ["ver", "criar", "editar", "remover"],
  modelo: ["ver", "criar", "editar", "remover"], // modelos de semana
} as const;

export const ac = createAccessControl(acoes);

// Admin: tudo, inclusive criar/bloquear usuários e definir papéis.
export const admin = ac.newRole({
  ...adminAc.statements,
  escala: ["ver", "editar", "sortear", "trocar", "publicar", "fechar", "apagar"],
  voluntario: ["ver", "criar", "editar", "remover"],
  modelo: ["ver", "criar", "editar", "remover"],
});

// Líder: monta e sorteia a semana, registra trocas e cadastra voluntários.
// Não fecha semana, não apaga, não remove voluntário e não gerencia contas.
// (Proposta inicial — ajuste com a liderança.)
export const lider = ac.newRole({
  escala: ["ver", "editar", "sortear", "trocar", "publicar"],
  voluntario: ["ver", "criar", "editar"],
  modelo: ["ver", "criar"],
});

// Futuro, quando o voluntário tiver acesso:
// export const voluntario = ac.newRole({ escala: ["ver"] });

export const papeis = { admin, lider };
