// TRECHO para juntar ao lib/auth.ts que já existe no portal (não substitui o arquivo inteiro).
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { admin as adminPlugin, username } from "better-auth/plugins";
import { ac, papeis } from "./permissoes";
import { usuarioValido } from "../escala/usuario";
import { prisma } from "../prisma"; // ajuste para o caminho do client do portal

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true, // ninguém se cadastra sozinho: só o admin cria contas
    minPasswordLength: 8,
  },
  plugins: [
    username({ usernameValidator: usuarioValido }), // aceita "claudio.silva"
    adminPlugin({ ac, roles: papeis, defaultRole: "lider" }),
  ],
});

// No cliente (lib/auth-client.ts):
// import { createAuthClient } from "better-auth/react";
// import { adminClient, usernameClient } from "better-auth/client/plugins";
// export const authClient = createAuthClient({
//   plugins: [usernameClient(), adminClient({ ac, roles: papeis })],
// });
// Login: authClient.signIn.username({ username: "claudio.silva", password })
