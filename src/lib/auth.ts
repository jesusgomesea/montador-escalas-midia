// Better Auth no servidor: login por nome de usuário, sem cadastro aberto.
// Só o admin cria contas (plugin admin). Papéis e permissões em ./auth/permissoes.ts.
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { admin as adminPlugin, username } from "better-auth/plugins";
import { ac, papeis } from "./auth/permissoes";
import { usuarioValido } from "./escala/usuario";
import { prisma } from "./prisma";

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true, // ninguém se cadastra sozinho
    minPasswordLength: 8,
  },
  plugins: [
    username({ usernameValidator: usuarioValido, maxUsernameLength: 40 }), // aceita "claudio.silva"
    adminPlugin({ ac, roles: papeis, defaultRole: "lider", adminRoles: ["admin"] }),
    nextCookies(), // precisa ser o último: grava o cookie de sessão em Server Actions
  ],
});

export type Sessao = typeof auth.$Infer.Session;
