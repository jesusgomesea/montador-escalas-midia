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
    <main className="pagina">
      <Suspense fallback={<p className="apoio py-10">Carregando…</p>}>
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
        <header className="cabecalho-pagina">
          <div className="flex flex-col items-start gap-3">
            <h1 className="titulo-pagina">Sem acesso</h1>
            <p className="apoio">Você não tem permissão para gerenciar as contas do portal.</p>
            <Link href="/" className="botao-secundario mt-3">
              Voltar
            </Link>
          </div>
        </header>
      </>
    );

  const [usuarios, voluntarios] = await Promise.all([listarUsuarios(), listarVoluntarios()]);
  return (
    <>
      <Topo usuario={u} />
      <header className="cabecalho-pagina">
        <div className="flex max-w-2xl flex-col gap-3">
          <h1 className="titulo-pagina">Usuários</h1>
          <p className="apoio">Contas de acesso ao portal. Voluntários com conta veem a própria escala, marcam quando podem servir e pedem troca.</p>
        </div>
        {u.papel === "admin" && (
          <Link href="/usuarios/permissoes" className="botao-secundario">
            Permissões dos papéis
          </Link>
        )}
      </header>
      <Gerenciar inicial={usuarios.map(publico)} eu={u.usuario} souAdmin={u.papel === "admin"} voluntarios={voluntarios.map((v) => ({ id: v.id, nome: v.nome, ativo: v.ativo }))} />
    </>
  );
}
