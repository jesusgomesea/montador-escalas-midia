// Escala pública (sem login): só leitura, só escalas PUBLICADAS. Para os voluntários.
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { usuarioAtual } from "@/lib/auth/servidor.ts";
import { lerSemana, listarFuncoes, listarSemanas, listarVoluntarios } from "@/lib/dados/escala.ts";
import { dataNaSemana, ddmm, periodo, rotuloLongo, somarDias } from "@/lib/escala/datas.ts";
import { DIAS } from "@/lib/escala/operacoes.ts";
import { Logo } from "../logo";
import { BotaoTema } from "../tema";

export const metadata: Metadata = { title: "Escala · Mídia IBN Teresina", description: "Escala publicada do Ministério de Mídia da IBN Teresina" };

export default function PaginaEscala() {
  return (
    <main className="pagina">
      <header className="flex items-center justify-between gap-3 border-b border-borda py-3">
        <Link href="/" aria-label="Início">
          <Logo className="h-9 w-auto sm:h-10" />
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
      <Suspense fallback={<p className="apoio py-10">Carregando escala…</p>}>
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
      <section className="flex flex-col gap-3 py-14">
        <h1 className="titulo-pagina">Nenhuma escala publicada no momento</h1>
        <p className="apoio">Assim que os líderes publicarem, ela aparece aqui.</p>
      </section>
    );
  const [registros, voluntarios, funcoes] = await Promise.all([Promise.all(publicadas.map((s) => lerSemana(s.id))), listarVoluntarios(), listarFuncoes()]);
  const nome = new Map(voluntarios.map((v) => [v.id, v.nome]));
  const nomeFuncao = new Map(funcoes.map((f) => [f.id, f.nome]));

  return (
    <div className="flex flex-col gap-16">
      {registros.map((r) => {
        if (!r) return null;
        const s = r.dados;
        const evento = s.tipo === "evento";
        const quando = evento && s.inicio ? periodo(s.inicio, s.fim) : s.inicio ? `${ddmm(s.inicio)} a ${ddmm(somarDias(s.inicio, 6))}` : null;
        return (
          <section key={s.id}>
            <header className="flex flex-col gap-3 pt-10 pb-10 sm:pt-14">
              <p className="font-semibold text-suave">{[evento && "Evento", quando].filter(Boolean).join(" · ")}</p>
              <h1 className="titulo-pagina">{s.titulo}</h1>
              {(s.versiculo || s.referencia) && (
                <p className="versiculo max-w-2xl">
                  {s.versiculo && <>“{s.versiculo}” </>}
                  {s.referencia && <span className="font-sans text-[0.9375rem] whitespace-nowrap text-suave not-italic">{s.referencia}</span>}
                </p>
              )}
            </header>
            <div className="lista border-t border-borda">
              {s.cultos.map((c) => {
                const data = c.data ?? dataNaSemana(s.inicio, c.dia);
                return (
                  <article key={c.id} className="grid grid-cols-1 gap-x-12 gap-y-4 py-8 md:grid-cols-[18rem_1fr]">
                    <div>
                      <p className="text-sm font-semibold text-suave">
                        {data ? rotuloLongo(data) : DIAS[c.dia]}
                        {c.turno && ` · ${c.turno}`}
                      </p>
                      <h2 className="titulo-secao mt-1">{c.titulo}</h2>
                    </div>
                    <ul className="lista">
                      {c.vagas.map((v) => (
                        <li key={v.id} className="flex items-baseline gap-4 py-2.5 first:pt-0 md:first:pt-1">
                          <span className="w-36 shrink-0 text-suave">
                            <span className="mr-2" aria-hidden="true">
                              {v.rotulo}
                            </span>
                            {v.funcaoId && nomeFuncao.get(v.funcaoId)}
                          </span>
                          <span className={v.pessoaId ? "font-semibold" : "text-suave"}>{v.pessoaId ? (nome.get(v.pessoaId) ?? "—") : "a definir"}
                            {v.aprendizId && <span className="font-normal text-suave"> + {nome.get(v.aprendizId) ?? "—"}, em treinamento</span>}
                          </span>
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
