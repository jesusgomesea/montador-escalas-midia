// `npm run dev`: sobe o Blobs local e o Next juntos. Ctrl+C encerra os dois.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { iniciarBlobsLocal } from "./blobs-local.ts";

// BLOBS_PASTA permite usar outra pasta (ex.: para testes sem tocar nos dados do dia a dia).
const pasta = process.env.BLOBS_PASTA ?? ".blobs-local";
const blobs = await iniciarBlobsLocal({ pasta });
console.log(`Blobs local em ${blobs.url} (pasta ${pasta}/)`);

const nextBin = createRequire(import.meta.url).resolve("next/dist/bin/next");
const next = spawn(process.execPath, [nextBin, "dev", ...process.argv.slice(2)], {
  stdio: "inherit",
  env: { ...process.env, BLOBS_LOCAL_URL: blobs.url },
});

const encerrar = async (codigo: number) => {
  await blobs.parar();
  process.exit(codigo);
};
next.on("exit", (codigo) => encerrar(codigo ?? 0));
for (const sinal of ["SIGINT", "SIGTERM"] as const) process.on(sinal, () => next.kill(sinal));
