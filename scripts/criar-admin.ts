// `npm run criar-admin`: cria uma conta de Admin pelo terminal (use para o primeiro acesso).
// Local: grava no Blobs local. Produção: defina NETLIFY_SITE_ID e NETLIFY_AUTH_TOKEN antes.
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { conectarBlobsLocal } from "./blobs-local.ts";
import { criarUsuario, sugerirUsuario } from "../src/lib/dados/usuarios.ts";
import { SENHA_MINIMA } from "../src/lib/auth/senha.ts";

try {
  process.loadEnvFile(".env");
} catch {}

const producao = !!(process.env.NETLIFY_SITE_ID && process.env.NETLIFY_AUTH_TOKEN);
const local = producao ? null : await conectarBlobsLocal();
if (local) process.env.BLOBS_LOCAL_URL = local.url;
console.log(producao ? "→ Gravando no Blobs do Netlify (produção)" : `→ Gravando no Blobs local (${local!.url})`);

const rl = createInterface({ input: stdin, output: stdout, terminal: true });

// Pergunta sem mostrar o que é digitado.
async function perguntarOculto(texto: string): Promise<string> {
  const r = rl as unknown as { _writeToOutput: (s: string) => void };
  const original = r._writeToOutput.bind(rl);
  r._writeToOutput = (s: string) => original(s.startsWith(texto) ? s : s.replace(/[^\r\n]/g, ""));
  const resposta = await rl.question(texto);
  r._writeToOutput = original;
  stdout.write("\n");
  return resposta;
}

try {
  const nome = (await rl.question("Nome completo: ")).trim();
  const sugestao = await sugerirUsuario(nome);
  const usuario = (await rl.question(`Usuário [${sugestao}]: `)).trim() || sugestao;
  let senha = "";
  for (;;) {
    senha = await perguntarOculto(`Senha (mín. ${SENHA_MINIMA} caracteres): `);
    if (senha.length < SENHA_MINIMA) { console.log("Senha curta demais."); continue; }
    if ((await perguntarOculto("Repita a senha: ")) !== senha) { console.log("As senhas não conferem."); continue; }
    break;
  }
  const u = await criarUsuario({ nome, usuario, papel: "admin", senha });
  console.log(`\n✔ Admin criado: ${u.nome} — entre com o usuário "${u.usuario}".`);
} catch (e) {
  console.error(`\n✖ ${(e as Error).message}`);
  process.exitCode = 1;
} finally {
  rl.close();
  await local?.parar();
}
