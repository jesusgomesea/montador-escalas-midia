import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { exigirUsuario } from "@/lib/auth/servidor.ts";
import { PAPEIS_EDITAVEIS, permissoesDe, type ConfigPermissoes } from "@/lib/auth/permissoes.ts";
import { lerConfigPermissoes } from "@/lib/dados/permissoes.ts";
import { Topo } from "../../topo";
import { TabelaPermissoes } from "./tabela";

export const metadata: Metadata = { title: "Permissões · Mídia IBN Teresina" };

export default function PaginaPermissoes() {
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
  if (u.papel !== "admin")
    return (
      <>
        <Topo usuario={u} />
        <header className="cabecalho-pagina">
          <div className="flex flex-col items-start gap-3">
            <h1 className="titulo-pagina">Sem acesso</h1>
            <p className="apoio">Só o Admin ajusta as permissões.</p>
          </div>
        </header>
      </>
    );

  const arquivo = await lerConfigPermissoes();
  const atual: ConfigPermissoes = {};
  for (const p of PAPEIS_EDITAVEIS) atual[p] = permissoesDe(p, arquivo?.papeis);
  const quando = arquivo
    ? new Date(arquivo.atualizadoEm).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Fortaleza" })
    : null;

  return (
    <>
      <Topo usuario={u} />
      <header className="cabecalho-pagina">
        <div className="flex max-w-2xl flex-col items-start gap-3">
          <Link href="/usuarios" className="botao-texto">
            ← Usuários
          </Link>
          <h1 className="titulo-pagina">Permissões dos papéis</h1>
          <p className="apoio">
            O que o Líder e o Voluntário podem fazer. O Admin sempre pode tudo, e só ele gerencia contas. Vale na hora, sem a pessoa precisar entrar de novo.
          </p>
          <p className="text-sm text-suave">{quando ? `Ajustado por ${arquivo!.atualizadoPor} em ${quando}.` : "Usando o padrão do portal."}</p>
        </div>
      </header>
      <TabelaPermissoes inicial={atual} ajustado={!!arquivo} />
    </>
  );
}
