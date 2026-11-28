// Escala pública (sem login): só leitura, só escalas PUBLICADAS. Para os voluntários.
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { usuarioAtual } from "@/lib/auth/servidor.ts";
import { lerSemana, listarSemanas, listarVoluntarios } from "@/lib/dados/escala.ts";
import { dataNaSemana, ddmm, periodo, rotuloLongo, somarDias } from "@/lib/escala/datas.ts";
import { DIAS } from "@/lib/escala/operacoes.ts";
import { Logo } from "../logo";
import { BotaoTema } from "../tema";

export const metadata: Metadata = { title: "Escala · Mídia IBN Teresina", description: "Escala publicada do Ministério de Mídia da IBN Teresina" };

export default function PaginaEscala() {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-5 sm:px-6 lg:px-10">
      <header className="cromo flex items-center justify-between gap-3 px-4 py-2.5">
        <Link href="/" aria-label="Início">
          <Logo className="h-9 w-auto sm:h-11" />
        </Link>
        <div className="flex items-center gap-2">
          <BotaoTema />
          <Suspense
            fallback={
              <Link href="/login" className="botao-secundario">
                Entrar
              </Link>
            }
          >
            <BotaoConta />
          </Suspense>
        </div>
      </header>
      <Suspense fallback={<p className="text-sm text-suave">Carregando escala…</p>}>
        <Escalas />
      </Suspense>
    </main>
  );
}

/** Logado: volta ao portal. Sem login: entrar (líderes e voluntários com conta). */
async function BotaoConta() {
  const u = await usuarioAtual();
  return (
    <Link href={u ? "/" : "/login"} className="botao-secundario">
      {u ? "Meu portal" : "Entrar"}
    </Link>
  );
}

async function Escalas() {
  await connection();
  const publicadas = (await listarSemanas()).filter((s) => s.status === "publicada");
  if (!publicadas.length)
    return (
      <section className="cartao text-center">
        <h1 className="text-2xl font-black">Nenhuma escala publicada no momento</h1>
        <p className="text-suave">Assim que os líderes publicarem, ela aparece aqui.</p>
      </section>
    );
  const [registros, voluntarios] = await Promise.all([Promise.all(publicadas.map((s) => lerSemana(s.id))), listarVoluntarios()]);
  const nome = new Map(voluntarios.map((v) => [v.id, v.nome]));

  return (
    <div className="flex flex-col gap-10">
      {registros.map((r) => {
        if (!r) return null;
        const s = r.dados;
        const evento = s.tipo === "evento";
        const quando = evento && s.inicio ? periodo(s.inicio, s.fim) : s.inicio ? `${ddmm(s.inicio)} a ${ddmm(somarDias(s.inicio, 6))}` : null;
        return (
          <section key={s.id} className="flex flex-col gap-4 surgir">
            <div>
              {evento && <span className="rounded-full bg-marca-solida px-2.5 py-0.5 text-xs font-black tracking-wide text-white uppercase">Evento</span>}
              <h1 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">{s.titulo}</h1>
              <p className="font-semibold text-marca">{[quando, s.referencia].filter(Boolean).join(" · ")}</p>
              {s.versiculo && <p className="mt-1 max-w-3xl text-suave italic">“{s.versiculo}”</p>}
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {s.cultos.map((c, i) => {
                const data = c.data ?? dataNaSemana(s.inicio, c.dia);
                const abreDia = evento && c.data && c.data !== s.cultos[i - 1]?.data;
                return (
                  <article key={c.id} className="cartao flex flex-col gap-3">
                    <div>
                      <p className={`text-xs font-black tracking-wide uppercase ${abreDia ? "text-marca" : "text-suave"}`}>
                        {data ? rotuloLongo(data) : DIAS[c.dia]}
                        {c.turno && ` · ${c.turno}`}
                      </p>
                      <h2 className="text-lg leading-tight font-black">{c.titulo}</h2>
                    </div>
                    <ul className="flex flex-col gap-1.5">
                      {c.vagas.map((v) => (
                        <li key={v.id} className="flex items-center gap-3">
                          <span className="w-8 text-center text-lg" aria-hidden="true">
                            {v.rotulo}
                          </span>
                          <span className={v.pessoaId ? "font-bold" : "text-suave"}>{v.pessoaId ? (nome.get(v.pessoaId) ?? "—") : "a definir"}</span>
                        </li>
                      ))}
                    </ul>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
