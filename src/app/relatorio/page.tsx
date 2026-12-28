// Relatório de participação: quem serviu quanto nos últimos 30/90/180 dias.
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { exigirUsuario } from "@/lib/auth/servidor.ts";
import { pode } from "@/lib/auth/permissoes.ts";
import { lerSemana, listarSemanas, listarVoluntarios } from "@/lib/dados/escala.ts";
import { ddmm, hoje, somarDias } from "@/lib/escala/datas.ts";
import { participacao } from "@/lib/escala/relatorio.ts";
import { Icone } from "../icones";
import { Topo } from "../topo";

export const metadata: Metadata = { title: "Relatório · Mídia IBN Teresina" };

const PERIODOS = [30, 90, 180] as const;

export default function PaginaRelatorio({ searchParams }: PageProps<"/relatorio">) {
  return (
    <main className="pagina">
      <Suspense fallback={<p className="apoio py-10">Montando o relatório…</p>}>
        <Conteudo searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Conteudo({ searchParams }: { searchParams: PageProps<"/relatorio">["searchParams"] }) {
  const u = await exigirUsuario();
  if (!pode(u, "escala", "ver")) redirect(u.voluntarioId ? "/minha-escala" : "/");
  const pedido = Number((await searchParams).dias);
  const dias = (PERIODOS as readonly number[]).includes(pedido) ? pedido : 90;

  const dia = hoje();
  const de = somarDias(dia, -dias);
  const [resumos, voluntarios] = await Promise.all([listarSemanas(), listarVoluntarios()]);
  // Só abre escalas que podem ter cultos no período ou depois de hoje (próxima escala de cada um).
  const relevantes = resumos.filter((s) => s.status !== "rascunho" && (!s.inicio || (s.fim ?? somarDias(s.inicio, 6)) >= de));
  const semanas = (await Promise.all(relevantes.map((s) => lerSemana(s.id)))).flatMap((r) => (r ? [r.dados] : []));
  const linhas = participacao(semanas, voluntarios, de, dia, dia);
  const ativos = linhas.filter((l) => l.ativo);
  const total = ativos.reduce((n, l) => n + l.escalas, 0);
  const maximo = Math.max(1, ...ativos.map((l) => l.escalas));
  const semServir = ativos.filter((l) => l.escalas === 0 && l.treinos === 0);
  const media = ativos.length ? total / ativos.length : 0;

  return (
    <>
      <Topo usuario={u} />
      <header className="cabecalho-pagina">
        <div className="flex max-w-2xl flex-col gap-3">
          <h1 className="titulo-pagina">Relatório de participação</h1>
          <p className="apoio">
            Escalas publicadas e fechadas de {ddmm(de)} a {ddmm(dia)}. Ajuda a ver quem está servindo demais e quem está parado.
          </p>
        </div>
        <nav aria-label="Período" className="flex gap-6">
          {PERIODOS.map((p) => (
            <Link key={p} href={`/relatorio?dias=${p}`} aria-current={p === dias ? "page" : undefined} className="aba">
              {p} dias
            </Link>
          ))}
        </nav>
      </header>

      <section className="grid grid-cols-2 gap-x-8 gap-y-8 border-t border-borda py-10 md:grid-cols-4" aria-label="Resumo">
        <Numero valor={String(total)} rotulo="vagas preenchidas" />
        <Numero valor={String(ativos.filter((l) => l.escalas > 0).length)} rotulo={`de ${ativos.length} voluntários serviram`} />
        <Numero valor={media.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} rotulo="escalas por pessoa (média)" />
        <Numero valor={String(semServir.length)} rotulo="ativos sem nenhuma escala" destaque={semServir.length > 0} />
      </section>

      {semServir.length > 0 && (
        <p className="border-t border-borda py-6">
          <strong>Sem escala no período:</strong> {semServir.map((l) => l.nome).join(", ")}.{" "}
          <span className="text-suave">Vale conversar: pode ser falta de disponibilidade ou de função cadastrada.</span>
        </p>
      )}

      <section className="overflow-x-auto border-t border-texto">
        <table className="w-full min-w-[44rem] text-left text-[0.9375rem]">
          <caption className="sr-only">Participação por voluntário</caption>
          <thead className="text-sm text-suave">
            <tr className="border-b border-borda [&>th]:py-3 [&>th]:pr-6 [&>th]:font-semibold">
              <th scope="col">Voluntário</th>
              <th scope="col">Escalas</th>
              <th scope="col">Funções</th>
              <th scope="col">Disponível</th>
              <th scope="col">Última · Próxima</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.id} className={`border-b border-borda [&>*]:py-3.5 [&>*]:pr-6 ${l.ativo ? "" : "text-suave"}`}>
                <th scope="row" className="font-semibold">
                  {l.nome}
                  {!l.ativo && <span className="ml-2 text-sm font-medium text-suave">(inativo)</span>}
                  {l.naoPodeProximas > 0 && (
                    <span className="ml-3 inline-flex items-center gap-1 align-middle text-sm font-medium text-suave" title="Datas futuras em que avisou que não pode">
                      <Icone nome="proibido" className="size-4" />
                      {l.naoPodeProximas}
                    </span>
                  )}
                </th>
                <td>
                  <div className="flex items-center gap-3">
                    <span className="w-5 text-right font-bold tabular-nums">{l.escalas}</span>
                    <span className="h-1.5 w-28 bg-superficie" aria-hidden="true">
                      <span className="block h-full bg-texto" style={{ width: `${(l.escalas / maximo) * 100}%` }} />
                    </span>
                  </div>
                </td>
                <td className="whitespace-pre">
                  {l.porFuncao.length ? l.porFuncao.map((f) => `${f.rotulo} ${f.n}`).join("   ") : <span className="text-suave">{l.treinos ? "" : "—"}</span>}
                  {l.treinos > 0 && <span className="text-suave">{l.porFuncao.length ? "   " : ""}{l.treinos} em treinamento</span>}
                </td>
                <td className="tabular-nums">{l.disponivel ? `${l.disponivel} culto${l.disponivel === 1 ? "" : "s"}` : <span className="text-suave">—</span>}</td>
                <td className="tabular-nums">
                  {l.ultima ? ddmm(l.ultima) : "—"} · {l.proxima ? <strong>{ddmm(l.proxima)}</strong> : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <p className="pt-5 text-sm text-suave">Escalas em rascunho e semanas sem data de início não entram na contagem.</p>
    </>
  );
}

function Numero({ valor, rotulo, destaque }: { valor: string; rotulo: string; destaque?: boolean }) {
  return (
    <div>
      <p className={`text-5xl leading-none font-bold tracking-tight tabular-nums ${destaque ? "text-marca" : ""}`}>{valor}</p>
      <p className="apoio mt-3">{rotulo}</p>
    </div>
  );
}
