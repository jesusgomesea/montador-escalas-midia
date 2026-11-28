import type { Metadata } from "next";
import { Suspense } from "react";
import { exigirUsuario } from "@/lib/auth/servidor.ts";
import { nomePapel, resumoPapel } from "@/lib/auth/permissoes.ts";
import { listarVoluntarios } from "@/lib/dados/escala.ts";
import { Topo } from "../topo";
import { FormSenha } from "./form-senha";

export const metadata: Metadata = { title: "Minha conta · Mídia IBN Teresina" };

export default function PaginaConta() {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-4 sm:px-6 lg:px-10">
      <Suspense fallback={<p className="text-sm text-suave">Carregando…</p>}>
        <Conteudo />
      </Suspense>
    </main>
  );
}

async function Conteudo() {
  const u = await exigirUsuario();
  const voluntario = u.voluntarioId ? (await listarVoluntarios()).find((v) => v.id === u.voluntarioId) : undefined;
  return (
    <>
      <Topo usuario={u} />
      <h1 className="text-3xl font-black tracking-tight">Minha conta</h1>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <section className="cartao flex flex-col gap-2">
          <h2 className="text-lg font-black">{u.nome}</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-suave">Usuário</dt>
            <dd className="font-semibold break-all">{u.usuario}</dd>
            <dt className="text-suave">Papel</dt>
            <dd className="font-semibold">{nomePapel[u.papel]}</dd>
            <dt className="text-suave">Voluntário</dt>
            <dd className="font-semibold">{voluntario ? voluntario.nome : "Não ligado"}</dd>
          </dl>
          <p className="text-sm text-suave">{resumoPapel[u.papel]}</p>
        </section>
        <FormSenha />
      </div>
    </>
  );
}
