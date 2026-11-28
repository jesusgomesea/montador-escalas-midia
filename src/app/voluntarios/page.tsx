import type { Metadata } from "next";
import { Suspense } from "react";
import { exigirUsuario } from "@/lib/auth/servidor.ts";
import { pode } from "@/lib/auth/permissoes.ts";
import { listarFuncoes, listarVoluntarios } from "@/lib/dados/escala.ts";
import { Topo } from "../topo";
import { Cadastro } from "./cadastro";

export const metadata: Metadata = { title: "Voluntários · Mídia IBN Teresina" };

export default function PaginaVoluntarios() {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 px-4 py-4 sm:px-6 lg:px-10">
      <Suspense fallback={<p className="text-sm text-suave">Carregando…</p>}>
        <Conteudo />
      </Suspense>
    </main>
  );
}

async function Conteudo() {
  const u = await exigirUsuario();
  const [voluntarios, funcoes] = await Promise.all([listarVoluntarios(), listarFuncoes()]);
  return (
    <>
      <Topo usuario={u} />
      <div>
        <h1 className="text-3xl font-black tracking-tight">Voluntários</h1>
        <p className="text-sm text-suave">Quem serve no ministério e quais funções cada um faz. Sem função marcada = faz qualquer uma.</p>
      </div>
      <Cadastro
        inicial={{ voluntarios, funcoes }}
        perm={{
          criarVoluntario: pode(u.papel, "voluntario", "criar"),
          editarVoluntario: pode(u.papel, "voluntario", "editar"),
          gerenciarFuncoes: pode(u.papel, "funcao", "criar"),
        }}
      />
    </>
  );
}
