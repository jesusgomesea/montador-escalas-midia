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
    <main className="pagina">
      <Suspense fallback={<p className="apoio py-10">Carregando…</p>}>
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
      <header className="cabecalho-pagina">
        <div className="flex max-w-2xl flex-col gap-3">
          <h1 className="titulo-pagina">Voluntários</h1>
          <p className="apoio">Quem serve no ministério e quais funções cada um faz. Sem função marcada = faz qualquer uma.</p>
        </div>
      </header>
      <Cadastro
        inicial={{ voluntarios, funcoes }}
        perm={{
          criarVoluntario: pode(u, "voluntario", "criar"),
          editarVoluntario: pode(u, "voluntario", "editar"),
          gerenciarFuncoes: pode(u, "funcao", "criar"),
        }}
      />
    </>
  );
}
