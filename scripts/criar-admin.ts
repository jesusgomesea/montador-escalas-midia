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

// Pergunta sem mostrar o que é digitado: lê tecla a tecla em modo "raw" do terminal.
function perguntarOculto(texto: string): Promise<string> {
  return new Promise((ok) => {
    stdout.write(texto);
    const tty = stdin.isTTY;
    if (tty) stdin.setRawMode(true);
    stdin.setEncoding("utf8");
    stdin.resume();
    let valor = "";
    const aoDigitar = (pedaco: string) => {
      for (const c of pedaco) {
        if (c === "\r" || c === "\n") {
          stdin.off("data", aoDigitar);
          if (tty) stdin.setRawMode(false);
          stdin.pause();
          stdout.write("\n");
          ok(valor);
          return;
        }
        if (c === "\u0003") process.exit(130); // Ctrl+C
        if (c === "\u007f" || c === "\b") valor = valor.slice(0, -1); // Backspace
        else if (c >= " ") valor += c;
      }
    };
    stdin.on("data", aoDigitar);
  });
}

try {
  // Perguntas visíveis com o readline; ele é fechado antes das senhas para não ecoar nada.
  const rl = createInterface({ input: stdin, output: stdout });
  const nome = (await rl.question("Nome completo: ")).trim();
  const sugestao = await sugerirUsuario(nome);
  const usuario = (await rl.question(`Usuário [${sugestao}]: `)).trim() || sugestao;
  rl.close();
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
  await local?.parar();
  process.exit(); // conexões abertas (stdin, keep-alive) não seguram o terminal
}
