import Link from "next/link";
import { Suspense } from "react";
import { exigirUsuario } from "@/lib/auth/servidor.ts";
import { nomePapel, pode } from "@/lib/auth/permissoes.ts";
import { listarModelos, listarSemanas } from "@/lib/dados/escala.ts";
import { sair } from "./login/actions";
import { NovaSemana } from "./nova-semana";
import { SeloStatus } from "./selo-status";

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
  const [semanas, modelos] = await Promise.all([listarSemanas(), listarModelos()]);

  return (
    <>
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight">Olá, {u.nome.split(" ")[0]}</h1>
          <p className="text-sm opacity-70">
            {u.usuario} · {nomePapel[u.papel]}
          </p>
        </div>
        <form action={sair}>
          <button type="submit" className="botao-secundario">
            Sair
          </button>
        </form>
      </header>

      {pode(u.papel, "escala", "editar") && <NovaSemana modelos={modelos.map((m) => ({ id: m.id, nome: m.nome }))} />}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-black">Semanas</h2>
        {semanas.length === 0 && <p className="text-sm opacity-70">Nenhuma semana ainda. Crie a primeira acima.</p>}
        {semanas.map((s) => (
          <Link key={s.id} href={`/semanas/${s.id}`} className="cartao flex items-center justify-between gap-3 transition hover:border-marca">
            <div className="min-w-0">
              <p className="truncate font-bold">{s.titulo}</p>
              <p className="truncate text-sm opacity-70">
                {s.referencia || "sem referência"} · {s.cultos} culto{s.cultos === 1 ? "" : "s"} · {s.preenchidas}/{s.vagas} vagas
              </p>
            </div>
            <SeloStatus status={s.status} />
          </Link>
        ))}
      </section>
    </>
  );
}
