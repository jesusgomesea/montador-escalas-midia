import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { usuarioAtual } from "@/lib/auth/servidor.ts";
import { Logo } from "../logo";
import { BotaoTema } from "../tema";
import { FormularioLogin } from "./formulario";

export const metadata: Metadata = { title: "Entrar · Mídia IBN Teresina" };

export default function PaginaLogin() {
  return (
    <main className="relative flex flex-1 items-center justify-center p-4">
      <Suspense>
        <JaLogado />
      </Suspense>
      <div className="absolute top-4 right-4">
        <BotaoTema />
      </div>
      <div className="flex w-full max-w-sm flex-col items-center gap-6">
        <Logo className="h-20 w-auto" />
        <section className="cartao w-full">
          <h1 className="text-2xl font-black tracking-tight">Ministério de Mídia</h1>
          <p className="mb-6 text-sm text-suave">Acesso da equipe: líderes e voluntários com conta</p>
          <FormularioLogin />
        </section>
      </div>
    </main>
  );
}

// Quem já tem sessão válida vai direto para o painel (lê o cookie, por isso fica no Suspense).
async function JaLogado() {
  if (await usuarioAtual()) redirect("/");
  return null;
}
