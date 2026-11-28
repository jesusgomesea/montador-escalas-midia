// Client único do Prisma 7 (driver adapter do Postgres).
// Em desenvolvimento o Next recarrega módulos; guardar no globalThis evita abrir conexões repetidas.
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const criar = () =>
  new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

const global = globalThis as unknown as { prisma?: ReturnType<typeof criar> };

export const prisma = global.prisma ?? criar();
if (process.env.NODE_ENV !== "production") global.prisma = prisma;
