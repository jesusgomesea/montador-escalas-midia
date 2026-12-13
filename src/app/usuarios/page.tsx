import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { exigirUsuario } from "@/lib/auth/servidor.ts";
import { pode } from "@/lib/auth/permissoes.ts";
import { listarUsuarios, publico } from "@/lib/dados/usuarios.ts";
import { listarVoluntarios } from "@/lib/dados/escala.ts";
import { Topo } from "../topo";
import { Gerenciar } from "./gerenciar";

export const metadata: Metadata = { title: "Usuários · Mídia IBN Teresina" };

export default function PaginaUsuarios() {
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
  if (!pode(u, "usuario", "ver"))
    return (
      <>
        <Topo usuario={u} />
        <section className="cartao">
          <h1 className="text-xl font-black">Sem acesso</h1>
          <p className="text-sm text-suave">Você não tem permissão para gerenciar as contas do portal.</p>
          <Link href="/" className="botao-secundario mt-3">
            Voltar
          </Link>
        </section>
      </>
    );

  const [usuarios, voluntarios] = await Promise.all([listarUsuarios(), listarVoluntarios()]);
  return (
    <>
      <Topo usuario={u} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black tracking-tight">Usuários</h1>
          <p className="text-sm text-suave">Contas de acesso ao portal. Voluntários com conta veem a própria escala, marcam quando podem servir e pedem troca.</p>
        </div>
        {u.papel === "admin" && (
          <Link href="/usuarios/permissoes" className="botao-secundario">
            🔐 Permissões dos papéis
          </Link>
        )}
      </div>
      <Gerenciar inicial={usuarios.map(publico)} eu={u.usuario} souAdmin={u.papel === "admin"} voluntarios={voluntarios.map((v) => ({ id: v.id, nome: v.nome, ativo: v.ativo }))} />
    </>
  );
}
