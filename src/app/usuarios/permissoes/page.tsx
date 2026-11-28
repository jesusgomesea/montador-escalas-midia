import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { exigirUsuario } from "@/lib/auth/servidor.ts";
import { PAPEIS_EDITAVEIS, permissoesDe, pode, type ConfigPermissoes } from "@/lib/auth/permissoes.ts";
import { lerConfigPermissoes } from "@/lib/dados/permissoes.ts";
import { Topo } from "../../topo";
import { TabelaPermissoes } from "./tabela";

export const metadata: Metadata = { title: "Permissões · Mídia IBN Teresina" };

export default function PaginaPermissoes() {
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
  if (!pode(u, "usuario", "editar"))
    return (
      <>
        <Topo usuario={u} />
        <section className="cartao">
          <h1 className="text-xl font-black">Sem acesso</h1>
          <p className="text-sm text-suave">Só o Admin ajusta as permissões.</p>
        </section>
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
      <Link href="/usuarios" className="-my-2 inline-flex min-h-10 items-center self-start text-sm font-semibold text-suave hover:text-marca">
        ← Usuários
      </Link>
      <div>
        <h1 className="text-3xl font-black tracking-tight">Permissões dos papéis</h1>
        <p className="text-sm text-suave">
          O que o Líder e o Voluntário podem fazer. O Admin sempre pode tudo, e só ele gerencia contas. Vale na hora, sem a pessoa precisar entrar de novo.
        </p>
        <p className="mt-1 text-xs font-semibold text-suave">
          {quando ? `Ajustado por ${arquivo!.atualizadoPor} em ${quando}.` : "Usando o padrão do portal."}
        </p>
      </div>
      <TabelaPermissoes inicial={atual} ajustado={!!arquivo} />
    </>
  );
}
