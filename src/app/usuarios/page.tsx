import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { exigirUsuario } from "@/lib/auth/servidor.ts";
import { pode } from "@/lib/auth/permissoes.ts";
import { listarUsuarios, publico } from "@/lib/dados/usuarios.ts";
import { Topo } from "../topo";
import { Gerenciar } from "./gerenciar";

export const metadata: Metadata = { title: "Usuários · Mídia IBN Teresina" };

export default function PaginaUsuarios() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 p-4">
      <Suspense fallback={<p className="text-sm text-suave">Carregando…</p>}>
        <Conteudo />
      </Suspense>
    </main>
  );
}

async function Conteudo() {
  const u = await exigirUsuario();
  if (!pode(u.papel, "usuario", "ver"))
    return (
      <>
        <Topo usuario={u} />
        <section className="cartao">
          <h1 className="text-xl font-black">Sem acesso</h1>
          <p className="text-sm text-suave">Só o Admin gerencia as contas do portal.</p>
          <Link href="/" className="botao-secundario mt-3">
            Voltar
          </Link>
        </section>
      </>
    );

  const usuarios = (await listarUsuarios()).map(publico);
  return (
    <>
      <Topo usuario={u} />
      <Link href="/" className="-mb-1 text-sm font-semibold text-suave hover:text-marca">
        ← Semanas
      </Link>
      <div>
        <h1 className="text-3xl font-black tracking-tight">Usuários</h1>
        <p className="text-sm text-suave">Contas de acesso ao portal. Voluntários não precisam de conta.</p>
      </div>
      <Gerenciar inicial={usuarios} eu={u.usuario} />
    </>
  );
}
