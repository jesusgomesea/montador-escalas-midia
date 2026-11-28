// Configuração do Prisma CLI (migrate, generate, seed).
// O CLI usa a conexão DIRETA do Neon (sem pooler), que é a exigida pelas migrações.
// O app em execução usa DATABASE_URL (com pooler) — veja src/lib/prisma.ts.
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env["DIRECT_URL"] ?? process.env["DATABASE_URL"],
  },
});
