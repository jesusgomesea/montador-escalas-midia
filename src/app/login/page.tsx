import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { usuarioAtual } from "@/lib/auth/servidor.ts";
import { FormularioLogin } from "./formulario";

export const metadata: Metadata = { title: "Entrar · Mídia IBN Teresina" };

export default function PaginaLogin() {
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <Suspense>
        <JaLogado />
      </Suspense>
      <section className="cartao w-full max-w-sm">
        <h1 className="text-2xl font-black tracking-tight">Ministério de Mídia</h1>
        <p className="mb-6 text-sm opacity-70">IBN Teresina · acesso de líderes</p>
        <FormularioLogin />
      </section>
    </main>
  );
}

// Quem já tem sessão válida vai direto para o painel (lê o cookie, por isso fica no Suspense).
async function JaLogado() {
  if (await usuarioAtual()) redirect("/");
  return null;
}
