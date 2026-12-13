import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { usuarioAtual, type Sessao } from "@/lib/auth/servidor.ts";
import { Landing } from "./landing";
import { nomePapel, pode } from "@/lib/auth/permissoes.ts";
import { listarModelos, listarPedidos, listarSemanas, type ResumoSemana } from "@/lib/dados/escala.ts";
import { ddmm, hoje, periodo, somarDias } from "@/lib/escala/datas.ts";
import { NovaSemana } from "./nova-semana";
import { programacoesEntre } from "@/lib/dados/quadros-avisos.ts";
import { ListaAvisos } from "./avisos";
import { avisosNaoLidos } from "./avisos-dados";
import { MinhaEscala } from "./minha-escala/conteudo";
import { SeloStatus } from "./selo-status";
import { Topo } from "./topo";

export default function Inicio() {
  return (
    <Suspense fallback={<p className="p-6 text-sm opacity-60">Carregando…</p>}>
      <Painel />
    </Suspense>
  );
}

async function Painel() {
  const u = await usuarioAtual();
  if (!u) return <Landing />; // sem login: página de apresentação
  // Quem não vê as escalas da equipe (o voluntário) vai direto para a própria escala.
  if (!pode(u, "escala", "ver")) redirect(u.voluntarioId ? "/minha-escala" : "/conta");
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-4 sm:px-6 lg:px-10">
      <PainelLogado u={u} />
    </main>
  );
}

async function PainelLogado({ u }: { u: Sessao }) {
  const [escalas, modelos, pedidos, avisos, programacoes] = await Promise.all([
    listarSemanas(),
    listarModelos(),
    listarPedidos(),
    avisosNaoLidos(u),
    pode(u, "escala", "editar") ? programacoesEntre(somarDias(hoje(), -7), somarDias(hoje(), 60)) : Promise.resolve([]),
  ]);
  // Pedidos de troca esperando o líder, por escala.
  const pendentes = new Map<string, number>();
  for (const p of pedidos) if (p.status === "pendente") pendentes.set(p.semanaId, (pendentes.get(p.semanaId) ?? 0) + 1);
  const eventos = escalas.filter((s) => s.tipo === "evento");
  const semanas = escalas.filter((s) => s.tipo !== "evento");
  // Semanas fechadas ficam recolhidas no fim: o painel mostra primeiro o que ainda dá trabalho.
  const semanasAbertas = semanas.filter((s) => s.status !== "fechada");
  const semanasFechadas = semanas.filter((s) => s.status === "fechada");
  const dia = hoje();
  // Eventos que ainda não acabaram aparecem primeiro, do mais próximo ao mais distante.
  const proximos = eventos.filter((e) => (e.fim ?? e.inicio ?? "9999") >= dia).sort((a, b) => (a.inicio ?? "").localeCompare(b.inicio ?? ""));
  const passados = eventos.filter((e) => !proximos.includes(e));

  return (
    <>
      <Topo usuario={u} />
      <div>
        <h1 className="text-3xl font-black tracking-tight">Olá, {u.nome.split(" ")[0]}</h1>
        <p className="text-sm text-suave">
          {u.usuario} · {nomePapel[u.papel]} ·{" "}
          <Link href="/conta" className="-my-2 inline-block py-2 font-semibold underline-offset-2 hover:text-marca hover:underline">
            Minha conta
          </Link>
        </p>
      </div>

      <ListaAvisos avisos={avisos} />

      {/* Admin/Líder que também serve: vê a própria escala igual aos voluntários. */}
      {u.voluntarioId && pode(u, "pessoal", "ver") ? (
        <section className="flex flex-col gap-4 rounded-3xl border border-borda p-3 sm:p-4" aria-label="Sua escala como voluntário">
          <h2 className="text-xl font-black">🙋 Sua escala</h2>
          <MinhaEscala u={u} eu={u.voluntarioId} />
        </section>
      ) : (
        pode(u, "usuario", "editar") && (
          <p className="text-sm text-suave">
            Você também serve nas escalas?{" "}
            <Link href="/usuarios" className="-my-2 inline-block py-2 font-semibold text-marca underline-offset-2 hover:underline">
              Ligue sua conta ao seu nome em Usuários
            </Link>{" "}
            para ver sua escala aqui.
          </p>
        )
      )}

      {pode(u, "escala", "editar") && <NovaSemana modelos={modelos.map((m) => ({ id: m.id, nome: m.nome }))} programacoes={programacoes} />}

      {proximos.length > 0 && (
        <section className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          <h2 className="col-span-full text-lg font-black">Próximos eventos</h2>
          {proximos.map((s) => (
            <ItemEscala key={s.id} s={s} pedidos={pendentes.get(s.id) ?? 0} />
          ))}
        </section>
      )}

      <section className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        <h2 className="col-span-full text-lg font-black">Semanas</h2>
        {semanas.length === 0 && <p className="text-sm text-suave">Nenhuma semana ainda. Crie a primeira acima.</p>}
        {semanas.length > 0 && semanasAbertas.length === 0 && <p className="text-sm text-suave">Todas as semanas estão fechadas. Crie a próxima acima.</p>}
        {semanasAbertas.map((s) => (
          <ItemEscala key={s.id} s={s} pedidos={pendentes.get(s.id) ?? 0} />
        ))}
        {semanasFechadas.length > 0 && (
          <details className="group col-span-full">
            <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-2 text-sm font-bold text-suave hover:text-marca">
              <span className="transition group-open:rotate-90" aria-hidden="true">▸</span>
              {semanasFechadas.length} semana{semanasFechadas.length === 1 ? " fechada" : "s fechadas"}
            </summary>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {semanasFechadas.map((s) => (
                <ItemEscala key={s.id} s={s} pedidos={pendentes.get(s.id) ?? 0} />
              ))}
            </div>
          </details>
        )}
      </section>

      {passados.length > 0 && (
        <section className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          <h2 className="col-span-full text-lg font-black">Eventos anteriores</h2>
          {passados.map((s) => (
            <ItemEscala key={s.id} s={s} pedidos={pendentes.get(s.id) ?? 0} />
          ))}
        </section>
      )}
    </>
  );
}

function ItemEscala({ s, pedidos }: { s: ResumoSemana; pedidos: number }) {
  const evento = s.tipo === "evento";
  const quando = evento && s.inicio ? periodo(s.inicio, s.fim) : s.inicio ? `${ddmm(s.inicio)} a ${ddmm(somarDias(s.inicio, 6))}` : null;
  return (
    <Link href={`/semanas/${s.id}`} className="cartao flex items-center justify-between gap-3 transition hover:border-marca">
      <div className="min-w-0">
        <p className="truncate font-bold">
          {evento && <span className="mr-2 rounded-full bg-marca-solida px-2 py-0.5 align-middle text-[0.65rem] font-black tracking-wide text-white uppercase">Evento</span>}
          {s.titulo}
        </p>
        <p className="truncate text-sm text-suave">
          {[quando, s.referencia, `${s.cultos} ${evento ? "programaç" + (s.cultos === 1 ? "ão" : "ões") : "culto" + (s.cultos === 1 ? "" : "s")}`, `${s.preenchidas}/${s.vagas} vagas`]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {s.status === "publicada" && s.preenchidas < s.vagas && (
          <p className="text-sm font-bold text-marca">
            ⚠ {s.vagas - s.preenchidas} vaga{s.vagas - s.preenchidas === 1 ? "" : "s"} sem ninguém
          </p>
        )}
        {pedidos > 0 && (
          <p className="text-sm font-bold text-marca">
            🔁 {pedidos} pedido{pedidos === 1 ? "" : "s"} de troca
          </p>
        )}
      </div>
      <SeloStatus status={s.status} />
    </Link>
  );
}
