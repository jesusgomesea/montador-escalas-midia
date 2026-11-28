import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { situacaoPrimeiroAcesso } from "@/lib/auth/primeiro-acesso.ts";
import { Logo } from "../logo";
import { FormularioPrimeiroAcesso } from "./formulario";

export const metadata: Metadata = { title: "Primeiro acesso · Mídia IBN Teresina", robots: { index: false } };

export default function PaginaPrimeiroAcesso() {
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <div className="flex w-full max-w-sm flex-col items-center gap-6">
        <Logo className="h-20 w-auto" />
        <Suspense fallback={<p className="text-sm text-suave">Carregando…</p>}>
          <Conteudo />
        </Suspense>
      </div>
    </main>
  );
}

async function Conteudo() {
  await connection();
  // Depois de usado (ou sem código configurado), a página simplesmente não existe.
  if ((await situacaoPrimeiroAcesso()) !== "disponivel") notFound();
  return (
    <section className="cartao w-full">
      <h1 className="text-2xl font-black tracking-tight">Primeiro acesso</h1>
      <p className="mb-5 text-sm text-suave">Crie a conta de Admin do portal. Esta página some assim que a conta for criada.</p>
      <FormularioPrimeiroAcesso />
    </section>
  );
}
