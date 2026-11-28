import Link from "next/link";
import { Suspense } from "react";
import { exigirUsuario } from "@/lib/auth/servidor.ts";
import { nomePapel, pode } from "@/lib/auth/permissoes.ts";
import { listarModelos, listarSemanas, type ResumoSemana } from "@/lib/dados/escala.ts";
import { ddmm, hoje, periodo, somarDias } from "@/lib/escala/datas.ts";
import { NovaSemana } from "./nova-semana";
import { SeloStatus } from "./selo-status";
import { Topo } from "./topo";

export default function Inicio() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4">
      <Suspense fallback={<p className="text-sm opacity-60">Carregando…</p>}>
        <Painel />
      </Suspense>
    </main>
  );
}

async function Painel() {
  const u = await exigirUsuario();
  const [escalas, modelos] = await Promise.all([listarSemanas(), listarModelos()]);
  const eventos = escalas.filter((s) => s.tipo === "evento");
  const semanas = escalas.filter((s) => s.tipo !== "evento");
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
          {u.usuario} · {nomePapel[u.papel]}
        </p>
      </div>

      {pode(u.papel, "escala", "editar") && <NovaSemana modelos={modelos.map((m) => ({ id: m.id, nome: m.nome }))} />}

      {proximos.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-black">Próximos eventos</h2>
          {proximos.map((s) => (
            <ItemEscala key={s.id} s={s} />
          ))}
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-black">Semanas</h2>
        {semanas.length === 0 && <p className="text-sm text-suave">Nenhuma semana ainda. Crie a primeira acima.</p>}
        {semanas.map((s) => (
          <ItemEscala key={s.id} s={s} />
        ))}
      </section>

      {passados.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-black">Eventos anteriores</h2>
          {passados.map((s) => (
            <ItemEscala key={s.id} s={s} />
          ))}
        </section>
      )}
    </>
  );
}

function ItemEscala({ s }: { s: ResumoSemana }) {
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
      </div>
      <SeloStatus status={s.status} />
    </Link>
  );
}
