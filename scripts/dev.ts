// `npm run dev`: sobe o Blobs local e o Next juntos. Ctrl+C encerra os dois.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { iniciarBlobsLocal } from "./blobs-local.ts";

const blobs = await iniciarBlobsLocal();
console.log(`Blobs local em ${blobs.url} (pasta .blobs-local/)`);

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
