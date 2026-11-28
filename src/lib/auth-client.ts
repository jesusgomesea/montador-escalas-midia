// Better Auth no navegador.
// Login: authClient.signIn.username({ username: "claudio.silva", password })
import { createAuthClient } from "better-auth/react";
import { adminClient, usernameClient } from "better-auth/client/plugins";
import { ac, papeis } from "./auth/permissoes";

export const authClient = createAuthClient({
  plugins: [usernameClient(), adminClient({ ac, roles: papeis })],
});
