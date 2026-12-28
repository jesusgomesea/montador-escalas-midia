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
    <main className="relative flex flex-1 items-center justify-center px-5">
      <Suspense>
        <JaLogado />
      </Suspense>
      <div className="absolute top-4 right-4">
        <BotaoTema />
      </div>
      <div className="flex w-full max-w-sm flex-col gap-12 py-16">
        <Logo className="h-16 w-auto self-start" />
        <section>
          <h1 className="titulo-pagina !text-[2rem]">Ministério de Mídia</h1>
          <p className="apoio mt-2 mb-8">Acesso da equipe: líderes e voluntários com conta</p>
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
