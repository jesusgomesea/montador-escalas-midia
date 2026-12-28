import type { Metadata } from "next";
import { Suspense } from "react";
import { exigirUsuario } from "@/lib/auth/servidor.ts";
import { nomePapel, resumoPapel } from "@/lib/auth/permissoes.ts";
import { listarVoluntarios } from "@/lib/dados/escala.ts";
import { Secao } from "../secao";
import { Topo } from "../topo";
import { FormSenha } from "./form-senha";

export const metadata: Metadata = { title: "Minha conta · Mídia IBN Teresina" };

export default function PaginaConta() {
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
  const voluntario = u.voluntarioId ? (await listarVoluntarios()).find((v) => v.id === u.voluntarioId) : undefined;
  return (
    <>
      <Topo usuario={u} />
      <header className="cabecalho-pagina">
        <h1 className="titulo-pagina">Minha conta</h1>
      </header>
      <Secao titulo={u.nome} apoio={resumoPapel[u.papel]}>
        <dl className="lista max-w-xl">
          {[
            ["Usuário", u.usuario],
            ["Papel", nomePapel[u.papel]],
            ["Voluntário", voluntario ? voluntario.nome : "Não ligado"],
          ].map(([rotulo, valor]) => (
            <div key={rotulo} className="flex items-baseline gap-4 py-3 first:pt-0">
              <dt className="w-28 shrink-0 text-suave">{rotulo}</dt>
              <dd className="font-semibold break-all">{valor}</dd>
            </div>
          ))}
        </dl>
      </Secao>
      <Secao titulo="Trocar minha senha">
        <FormSenha />
      </Secao>
    </>
  );
}
