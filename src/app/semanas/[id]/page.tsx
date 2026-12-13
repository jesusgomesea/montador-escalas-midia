import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { exigirUsuario } from "@/lib/auth/servidor.ts";
import { pode } from "@/lib/auth/permissoes.ts";
import { confirmacoesValidas, lerHistorico, lerSemana, listarFuncoes, listarPedidos, listarTrocas, listarVoluntarios } from "@/lib/dados/escala.ts";
import { programacoesEntre } from "@/lib/dados/quadros-avisos.ts";
import { somarDias } from "@/lib/escala/datas.ts";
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
  if (!pode(u, "escala", "ver")) redirect(u.voluntarioId ? "/minha-escala" : "/");
  const { id } = await params;
  const [registro, voluntarios, funcoes, historico, trocas, pedidos] = await Promise.all([
    lerSemana(id),
    listarVoluntarios(),
    listarFuncoes(),
    lerHistorico(),
    listarTrocas(id),
    listarPedidos(id),
  ]);
  if (!registro) notFound();
  const s = registro.dados;
  const programacoes = s.tipo !== "evento" && s.inicio ? await programacoesEntre(s.inicio, somarDias(s.inicio, 6)) : [];
  const confirmadas = await confirmacoesValidas([registro.dados]);
  const confirmacoes = Object.fromEntries([...confirmadas.values()].map((c) => [c.vagaId, c.pessoaId]));

  const perm: Permissoes = {
    editar: pode(u, "escala", "editar"),
    sortear: pode(u, "escala", "sortear"),
    trocar: pode(u, "escala", "trocar"),
    publicar: pode(u, "escala", "publicar"),
    fechar: pode(u, "escala", "fechar"),
    apagar: pode(u, "escala", "apagar"),
    criarVoluntario: pode(u, "voluntario", "criar"),
    criarModelo: pode(u, "modelo", "criar"),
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
        pedidosIniciais={pedidos}
        confirmacoes={confirmacoes}
        programacoes={programacoes}
        perm={perm}
      />
    </>
  );
}
