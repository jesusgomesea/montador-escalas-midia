"use client";
// Gerenciador de avisos: a semana seguinte como uma agenda (segunda a domingo, um dia por linha).
// Digita-se ao lado de cada dia; o texto para o grupo e a sugestão de escala aparecem ao lado.
import { useState, useTransition } from "react";
import { DIAS_LONGOS, ddmm, diaDaSemana, diasEntre, rotuloCurto, somarDias } from "@/lib/escala/datas.ts";
import { lerTextoAvisos, ordenar, sugerirEscala, sugestoesParaSemana, textoDosAvisos, type Programacao } from "@/lib/escala/avisos-semana.ts";
import type { QuadroAvisos } from "@/lib/dados/quadros-avisos.ts";
import { Icone } from "../icones";
import { Alerta } from "../secao";
import { apagarAvisos, montarEscalaDosAvisos, salvarAvisos } from "./actions";

type SemanaResumo = { id: string; inicio: string; status: string; cultos: { titulo: string; dia: number }[] };
const novoId = () => Math.random().toString(36).slice(2, 12);

/** Avisos salvos desta semana (segunda `inicio` a domingo). */
function quadroDa(quadros: QuadroAvisos[], inicio: string) {
  const fim = somarDias(inicio, 6);
  return quadros.find((q) => q.base === somarDias(inicio, -1)) ?? quadros.find((q) => q.itens.some((p) => p.data >= inicio && p.data <= fim));
}

export function PainelAvisos(props: { quadros: QuadroAvisos[]; inicioInicial: string; semanas: SemanaResumo[] }) {
  const [quadros, setQuadros] = useState(props.quadros);
  const [inicio, setInicio] = useState(props.inicioInicial);
  const atual = quadroDa(quadros, inicio);
  const [itens, setItens] = useState<Programacao[]>(() => atual?.itens ?? []);
  const [manuais, setManuais] = useState<Set<string>>(() => new Set(atual?.itens.map((p) => p.id))); // 🎬 já decidido
  const [vazios, setVazios] = useState<Record<string, string>>({}); // id reservado para a próxima linha de cada dia
  const [colando, setColando] = useState(false);
  const [colado, setColado] = useState("");
  const [sujo, setSujo] = useState(false);
  const [msg, setMsg] = useState<{ texto: string; ok?: boolean } | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [pendente, iniciar] = useTransition();
  const [extras, setExtras] = useState<Set<string>>(() => new Set()); // dias com mais uma linha aberta
  const [focar, setFocar] = useState<string | null>(null);

  const fim = somarDias(inicio, 6);
  const dias = diasEntre(inicio, fim);
  const daSemana = ordenar(itens).filter((p) => p.data >= inicio && p.data <= fim);
  const texto = textoDosAvisos(daSemana.filter((p) => p.texto.trim()));
  const vazioDe = (dia: string) => vazios[dia] ?? `novo-${dia}`;

  function trocarSemana(n: number) {
    if (sujo && !confirm("Há mudanças não salvas nesta semana. Trocar de semana mesmo assim?")) return;
    const ini = somarDias(inicio, 7 * n);
    const q = quadroDa(quadros, ini);
    setInicio(ini);
    setItens(q?.itens ?? []);
    setManuais(new Set(q?.itens.map((p) => p.id)));
    setVazios({});
    setExtras(new Set());
    setSujo(false);
    setMsg(null);
  }
  const mudar = (fn: (xs: Programacao[]) => Programacao[]) => {
    setItens(fn);
    setSujo(true);
  };
  const editar = (id: string, campos: Partial<Programacao>) =>
    mudar((xs) =>
      xs.map((p) => {
        if (p.id !== id) return p;
        const novo = { ...p, ...campos };
        // Enquanto ninguém mexeu no 🎬, ele acompanha o nome (culto → escala de mídia).
        if (campos.texto !== undefined && !manuais.has(id)) novo.escala = sugerirEscala(novo.texto);
        return novo;
      }),
    );
  /** Digitar na linha vazia de um dia cria a programação (mesmo id/key: o cursor continua lá). */
  function criarNoDia(dia: string, textoDigitado: string) {
    const id = vazioDe(dia);
    mudar((xs) => [...xs, { id, data: dia, texto: textoDigitado, hora: "", escala: sugerirEscala(textoDigitado) }]);
    setVazios((v) => ({ ...v, [dia]: `novo-${dia}-${novoId()}` }));
    setExtras((s) => {
      const n = new Set(s);
      n.delete(dia);
      return n;
    });
    setFocar(id);
  }

  async function gravar(): Promise<boolean> {
    const validos = daSemana.filter((p) => p.texto.trim());
    if (!validos.length) {
      setMsg({ texto: "Escreva pelo menos uma programação." });
      return false;
    }
    const r = await salvarAvisos({ id: atual?.id, base: somarDias(inicio, -1), itens: validos });
    if (!r.ok) {
      setMsg({ texto: r.erro });
      return false;
    }
    setQuadros((qs) => [r.quadro, ...qs.filter((q) => q.id !== r.quadro.id)]);
    setItens(r.quadro.itens);
    setManuais(new Set(r.quadro.itens.map((p) => p.id)));
    setVazios({});
    setSujo(false);
    return true;
  }

  // Programações com 🎬, agrupadas pela semana da escala (domingo a sábado) onde caem.
  const porSemana = (() => {
    const grupos = new Map<string, { inicio: string; semana?: SemanaResumo; itens: Programacao[] }>();
    for (const p of daSemana.filter((p) => p.escala && p.texto.trim())) {
      const semana = props.semanas.find((s) => s.status !== "fechada" && s.inicio <= p.data && p.data <= somarDias(s.inicio, 6));
      const ini = semana?.inicio ?? somarDias(p.data, -diaDaSemana(p.data));
      const g = grupos.get(ini) ?? { inicio: ini, semana, itens: [] };
      g.itens.push(p);
      grupos.set(ini, g);
    }
    return [...grupos.values()].map((g) => {
      const existentes = new Set(g.semana ? sugestoesParaSemana(g.itens, g.semana.inicio, g.semana.cultos).filter((s) => s.jaExiste).map((s) => s.id) : []);
      return { ...g, existentes, faltam: g.itens.filter((p) => !existentes.has(p.id)).length };
    });
  })();

  return (
    <div className={pendente ? "cursor-progress" : ""}>
      {/* ───── Semana ───── */}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 border-t border-borda py-6">
        <div>
          <p className="titulo-secao">
            {rotuloCurto(inicio)} a {rotuloCurto(fim)}
          </p>
          <p className="text-sm text-suave">{atual ? (sujo ? "Mudanças não salvas" : "Avisos salvos ✓") : sujo ? "Ainda não salvos" : "Nada lançado nesta semana"}</p>
        </div>
        <div className="flex gap-3">
          <button className="botao-secundario" onClick={() => trocarSemana(-1)} aria-label="Semana anterior">
            ← Anterior
          </button>
          <button className="botao-secundario" onClick={() => trocarSemana(1)} aria-label="Próxima semana">
            Próxima →
          </button>
        </div>
      </div>

      {msg && <Alerta texto={msg.texto} erro={!msg.ok} aoFechar={() => setMsg(null)} />}

      <div className="grid grid-cols-1 items-start gap-x-14 border-t border-borda lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        {/* ───── Agenda ───── */}
        <section className="flex flex-col gap-6 py-10" aria-labelledby="titulo-agenda">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1.5">
              <h2 id="titulo-agenda" className="titulo-secao">
                Programação de cada dia
              </h2>
              <p className="apoio">Escreva ao lado do dia. Dia sem nada fica fora do aviso.</p>
            </div>
            <button className="botao-secundario" onClick={() => setColando((v) => !v)}>
              <Icone nome="colar" />
              Colar do WhatsApp
            </button>
          </div>

          {colando && (
            <div className="flex flex-col gap-4 border-y border-borda py-6">
              <label className="rotulo">
                Cole o aviso como ele vai no grupo
                <textarea
                  value={colado}
                  onChange={(e) => setColado(e.target.value)}
                  rows={6}
                  autoFocus
                  placeholder={"AVISOS:\n- QUARTA: Quarta Profética\n- SÁBADO: Culto\n- DOMINGO: Culto da Família"}
                  className="campo text-[0.9375rem]"
                />
              </label>
              <div className="flex flex-wrap gap-3">
                <button
                  className="botao"
                  disabled={!colado.trim()}
                  onClick={() => {
                    const { itens: lidos, ignoradas } = lerTextoAvisos(colado, somarDias(inicio, -1), novoId);
                    const dentro = lidos.filter((p) => p.data <= fim);
                    if (!dentro.length) return setMsg({ texto: "Não achei nenhuma linha com dia da semana (ex.: “QUARTA: Culto”)." });
                    mudar((xs) => [...xs.filter((p) => p.data < inicio || p.data > fim), ...dentro]);
                    setManuais(new Set());
                    setColado("");
                    setColando(false);
                    setMsg({
                      ok: true,
                      texto: `Pronto: ${dentro.length} programaç${dentro.length === 1 ? "ão" : "ões"} na agenda. Confira e salve.${ignoradas.length ? ` Ficou de fora (sem dia da semana): ${ignoradas.join(" · ")}` : ""}`,
                    });
                  }}
                >
                  Preencher a agenda
                </button>
                <button className="botao-secundario" onClick={() => setColando(false)}>
                  Cancelar
                </button>
              </div>
            </div>
          )}

          <ul className="lista border-y border-borda">
            {dias.map((dia) => {
              const doDia = daSemana.filter((p) => p.data === dia);
              const linhas = [...doDia, { id: vazioDe(dia), data: dia, texto: "", hora: "", escala: false, vazio: true }];
              return (
                <li key={dia} className="grid grid-cols-[4.75rem_1fr] gap-x-4 py-3">
                  <div className="pt-2">
                    <p className="leading-tight font-semibold">{DIAS_LONGOS[diaDaSemana(dia)]}</p>
                    <p className="text-sm text-suave tabular-nums">{ddmm(dia)}</p>
                  </div>
                  <div className="flex min-w-0 flex-col gap-1.5">
                    {linhas.map((p) => {
                      const vazio = "vazio" in p;
                      if (vazio && doDia.length && !extras.has(dia)) {
                        // Linha extra discreta para mais uma programação no mesmo dia.
                        return (
                          <button key={p.id} className="botao-texto self-start" onClick={() => {
                              setExtras((s) => new Set(s).add(dia));
                              setFocar(p.id);
                            }}>
                            + outra programação neste dia
                          </button>
                        );
                      }
                      return (
                        <div key={p.id} className="flex min-w-0 flex-wrap items-center gap-2 sm:flex-nowrap">
                          <input
                            value={p.texto}
                            autoFocus={focar === p.id}
                            aria-label={`Programação de ${DIAS_LONGOS[diaDaSemana(dia)]}`}
                            placeholder={vazio ? "Digite a programação…" : ""}
                            onChange={(e) => (vazio ? e.target.value && criarNoDia(dia, e.target.value) : editar(p.id, { texto: e.target.value }))}
                            className={`campo min-w-0 flex-1 basis-full sm:basis-0 ${vazio ? "!border-borda" : "font-semibold"}`}
                          />
                          {!vazio && (
                            <>
                              <input
                                value={p.hora}
                                aria-label="Hora (opcional)"
                                placeholder="hora"
                                onChange={(e) => editar(p.id, { hora: e.target.value })}
                                className="campo w-18 !px-2 text-center"
                              />
                              <button
                                type="button"
                                aria-pressed={p.escala}
                                title={p.escala ? "Tem escala de mídia: vira culto na escala" : "Sem escala de mídia"}
                                onClick={() => {
                                  setManuais((m) => new Set(m).add(p.id));
                                  editar(p.id, { escala: !p.escala });
                                }}
                                className="opcao"
                              >
                                {p.escala ? "Tem mídia" : "Sem mídia"}
                              </button>
                              <button className="botao-icone" aria-label={`Remover ${p.texto || "programação"}`} onClick={() => mudar((xs) => xs.filter((x) => x.id !== p.id))}>
                                <Icone nome="fechar" className="size-4" />
                              </button>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <button
              className="botao"
              disabled={pendente || !sujo}
              onClick={() =>
                iniciar(async () => {
                  if (await gravar()) setMsg({ ok: true, texto: "Avisos salvos." });
                })
              }
            >
              {sujo ? "Salvar avisos" : "Salvo ✓"}
            </button>
            <span className="text-sm text-suave">Tem mídia = precisa de escala; vira culto na escala.</span>
            {atual && (
              <button
                className="botao-texto ml-auto"
                disabled={pendente}
                onClick={() => {
                  if (!confirm("Apagar os avisos desta semana? As escalas já montadas não mudam.")) return;
                  iniciar(async () => {
                    const r = await apagarAvisos(atual.id);
                    if (!r.ok) return setMsg({ texto: r.erro ?? "Não deu para apagar." });
                    setQuadros((qs) => qs.filter((q) => q.id !== atual.id));
                    setItens([]);
                    setSujo(false);
                  });
                }}
              >
                Apagar avisos
              </button>
            )}
          </div>
        </section>

        <div className="min-w-0 lg:border-l lg:border-borda lg:pl-14">
          {/* ───── Texto para o grupo ───── */}
          <section className="flex flex-col gap-5 border-t border-borda py-10 lg:border-t-0" aria-labelledby="titulo-texto">
            <div className="flex flex-col gap-4">
              <h2 id="titulo-texto" className="titulo-secao">
                Como fica no grupo
              </h2>
              <div className="order-last flex gap-3">
                <button
                  className="botao-secundario"
                  disabled={!daSemana.some((p) => p.texto.trim())}
                  onClick={async () => {
                    await navigator.clipboard.writeText(texto);
                    setCopiado(true);
                    setTimeout(() => setCopiado(false), 2000);
                  }}
                >
                  {copiado ? "Copiado ✓" : "Copiar"}
                </button>
                <a className="botao-secundario" href={`https://wa.me/?text=${encodeURIComponent(texto)}`} target="_blank" rel="noreferrer">
                  <Icone nome="celular" />
                  WhatsApp
                </a>
              </div>
            </div>
            <pre className="rounded-md bg-superficie p-5 font-sans text-[0.9375rem] whitespace-pre-wrap">
              {daSemana.some((p) => p.texto.trim()) ? texto : "O texto aparece aqui enquanto você escreve."}
            </pre>
          </section>

          {/* ───── Escala ───── */}
          <section className="flex flex-col gap-5 border-t border-borda py-10" aria-labelledby="titulo-sugestao">
            <div className="flex flex-col gap-1.5">
              <h2 id="titulo-sugestao" className="titulo-secao">
                Levar para a escala
              </h2>
              <p className="apoio">As programações com mídia viram cultos, já com as vagas do culto parecido mais recente.</p>
            </div>
            {porSemana.length === 0 && <p className="apoio">Nenhuma programação com mídia ainda.</p>}
            {porSemana.map((g) => (
              <div key={g.inicio} className="flex flex-col gap-2 not-last:border-b not-last:border-borda not-last:pb-6">
                <p className="font-semibold">
                  Escala de {ddmm(g.inicio)} a {ddmm(somarDias(g.inicio, 6))}
                  {g.semana && <span className="ml-1 text-sm font-medium text-suave">· {g.faltam ? "já criada" : "tudo já está nela"}</span>}
                </p>
                <p className="apoio">
                  {g.itens.map((p) => `${g.existentes.has(p.id) ? "✓ " : ""}${p.texto} (${rotuloCurto(p.data)}${p.hora ? ` · ${p.hora}` : ""})`).join(" · ")}
                </p>
                <button
                  className={`${g.semana && (!g.faltam || g.semana.status !== "rascunho") ? "botao-secundario" : "botao"} mt-2 self-start`}
                  disabled={pendente}
                  onClick={() =>
                    iniciar(async () => {
                      if (sujo && !(await gravar())) return;
                      const r = await montarEscalaDosAvisos(g.inicio);
                      if (r && !r.ok) setMsg({ texto: r.erro });
                    })
                  }
                >
                  {!g.semana ? "Criar esta escala" : g.faltam && g.semana.status === "rascunho" ? "Adicionar na escala" : "Abrir a escala"}
                </button>
              </div>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
}
