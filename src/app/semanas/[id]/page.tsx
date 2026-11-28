import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { exigirUsuario } from "@/lib/auth/servidor.ts";
import { pode } from "@/lib/auth/permissoes.ts";
import { lerHistorico, lerSemana, listarFuncoes, listarTrocas, listarVoluntarios } from "@/lib/dados/escala.ts";
import { Topo } from "../../topo";
import { Editor, type Permissoes } from "./editor";

export default function PaginaSemana({ params }: PageProps<"/semanas/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 px-4 py-4 sm:px-6 lg:px-10">
      <Suspense fallback={<p className="text-sm opacity-60">Carregando semana…</p>}>
        <Conteudo params={params} />
      </Suspense>
    </main>
  );
}

async function Conteudo({ params }: { params: PageProps<"/semanas/[id]">["params"] }) {
  const u = await exigirUsuario();
  const { id } = await params;
  const [registro, voluntarios, funcoes, historico, trocas] = await Promise.all([
    lerSemana(id),
    listarVoluntarios(),
    listarFuncoes(),
    lerHistorico(),
    listarTrocas(id),
  ]);
  if (!registro) notFound();

  const perm: Permissoes = {
    editar: pode(u.papel, "escala", "editar"),
    sortear: pode(u.papel, "escala", "sortear"),
    trocar: pode(u.papel, "escala", "trocar"),
    publicar: pode(u.papel, "escala", "publicar"),
    fechar: pode(u.papel, "escala", "fechar"),
    apagar: pode(u.papel, "escala", "apagar"),
    criarVoluntario: pode(u.papel, "voluntario", "criar"),
    criarModelo: pode(u.papel, "modelo", "criar"),
  };

  return (
    <>
      <Topo usuario={u} />
      <Link href="/" className="-my-2 inline-flex min-h-10 items-center self-start text-sm font-semibold text-suave hover:text-marca">
        ← Semanas
      </Link>
      <Editor
        inicial={registro.dados}
        etagInicial={registro.etag}
        voluntariosIniciais={voluntarios}
        funcoes={funcoes}
        historico={historico}
        trocasIniciais={trocas}
        perm={perm}
      />
    </>
  );
}
