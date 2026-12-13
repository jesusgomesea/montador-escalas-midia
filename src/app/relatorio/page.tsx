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
import { Topo } from "../topo";

export const metadata: Metadata = { title: "Relatório · Mídia IBN Teresina" };

const PERIODOS = [30, 90, 180] as const;

export default function PaginaRelatorio({ searchParams }: PageProps<"/relatorio">) {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 px-4 py-4 sm:px-6 lg:px-10">
      <Suspense fallback={<p className="text-sm text-suave">Montando o relatório…</p>}>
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
  const semServir = ativos.filter((l) => l.escalas === 0);
  const media = ativos.length ? total / ativos.length : 0;

  return (
    <>
      <Topo usuario={u} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black tracking-tight">Relatório de participação</h1>
          <p className="text-sm text-suave">
            Escalas publicadas e fechadas de {ddmm(de)} a {ddmm(dia)}. Ajuda a ver quem está servindo demais e quem está parado.
          </p>
        </div>
        <nav aria-label="Período" className="flex gap-1 rounded-full border border-borda bg-superficie p-1">
          {PERIODOS.map((p) => (
            <Link
              key={p}
              href={`/relatorio?dias=${p}`}
              aria-current={p === dias ? "page" : undefined}
              className={`inline-flex min-h-9 items-center rounded-full px-3 text-sm font-bold transition ${p === dias ? "bg-marca-solida text-white" : "text-suave hover:text-marca"}`}
            >
              {p} dias
            </Link>
          ))}
        </nav>
      </div>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Resumo">
        <Numero valor={String(total)} rotulo="vagas preenchidas" />
        <Numero valor={String(ativos.filter((l) => l.escalas > 0).length)} rotulo={`de ${ativos.length} voluntários serviram`} />
        <Numero valor={media.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} rotulo="escalas por pessoa (média)" />
        <Numero valor={String(semServir.length)} rotulo="ativos sem nenhuma escala" destaque={semServir.length > 0} />
      </section>

      {semServir.length > 0 && (
        <p className="cartao text-sm">
          <strong>Sem escala no período:</strong> {semServir.map((l) => l.nome).join(", ")}. Vale conversar: pode ser falta de disponibilidade ou de função cadastrada.
        </p>
      )}

      <section className="cartao overflow-x-auto !p-0">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <caption className="sr-only">Participação por voluntário</caption>
          <thead className="text-xs tracking-wide text-suave uppercase">
            <tr className="border-b border-borda">
              <th scope="col" className="px-4 py-3">Voluntário</th>
              <th scope="col" className="px-4 py-3">Escalas</th>
              <th scope="col" className="px-4 py-3">Funções</th>
              <th scope="col" className="px-4 py-3">Disponível</th>
              <th scope="col" className="px-4 py-3">Última · Próxima</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.id} className={`border-b border-borda last:border-0 ${l.ativo ? "" : "opacity-50"}`}>
                <th scope="row" className="px-4 py-3 font-bold">
                  {l.nome}
                  {!l.ativo && <span className="ml-2 text-xs font-semibold text-suave">(inativo)</span>}
                  {l.naoPodeProximas > 0 && (
                    <span className="ml-2 text-xs font-semibold text-suave" title="Datas futuras em que avisou que não pode">
                      ⛔ {l.naoPodeProximas}
                    </span>
                  )}
                </th>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="w-6 text-right font-black tabular-nums">{l.escalas}</span>
                    <span className="h-2 w-28 overflow-hidden rounded-full bg-superficie" aria-hidden="true">
                      <span className="block h-full rounded-full bg-marca-solida" style={{ width: `${(l.escalas / maximo) * 100}%` }} />
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3">{l.porFuncao.length ? l.porFuncao.map((f) => `${f.rotulo} ${f.n}`).join("  ") : <span className="text-suave">—</span>}</td>
                <td className="px-4 py-3 tabular-nums">{l.disponivel ? `${l.disponivel} culto${l.disponivel === 1 ? "" : "s"}` : <span className="text-suave">—</span>}</td>
                <td className="px-4 py-3 tabular-nums">
                  {l.ultima ? ddmm(l.ultima) : "—"} · {l.proxima ? <strong>{ddmm(l.proxima)}</strong> : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <p className="text-xs text-suave">Escalas em rascunho e semanas sem data de início não entram na contagem.</p>
    </>
  );
}

function Numero({ valor, rotulo, destaque }: { valor: string; rotulo: string; destaque?: boolean }) {
  return (
    <div className="cartao !py-4">
      <p className={`text-3xl font-black tabular-nums ${destaque ? "text-marca" : ""}`}>{valor}</p>
      <p className="text-sm text-suave">{rotulo}</p>
    </div>
  );
}
