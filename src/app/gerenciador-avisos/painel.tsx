"use client";
// Tela do Gerenciador de avisos: colar/escrever as programações, gerar o texto do grupo e levar
// as que têm escala de mídia para a escala da semana.
import { useMemo, useState, useTransition } from "react";
import { ddmm, diaDaSemana, ehData, rotuloCurto, rotuloLongo, somarDias } from "@/lib/escala/datas.ts";
import { lerTextoAvisos, nomeDoDia, ordenar, sugestoesParaSemana, textoDosAvisos, type Programacao } from "@/lib/escala/avisos-semana.ts";
import type { QuadroAvisos } from "@/lib/dados/quadros-avisos.ts";
import { apagarAvisos, montarEscalaDosAvisos, salvarAvisos } from "./actions";

type SemanaResumo = { id: string; inicio: string; status: string; cultos: { titulo: string; dia: number }[] };
const id = () => Math.random().toString(36).slice(2, 12);

export function PainelAvisos(props: { quadros: QuadroAvisos[]; inicial: QuadroAvisos | null; baseNova: string; semanas: SemanaResumo[] }) {
  const [quadros, setQuadros] = useState(props.quadros);
  const [atualId, setAtualId] = useState(props.inicial?.id);
  const [base, setBase] = useState(props.inicial?.base ?? props.baseNova);
  const [itens, setItens] = useState<Programacao[]>(props.inicial?.itens ?? []);
  const [colado, setColado] = useState("");
  const [sujo, setSujo] = useState(false);
  const [msg, setMsg] = useState<{ texto: string; ok?: boolean } | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [pendente, iniciar] = useTransition();

  const mudar = (fn: (xs: Programacao[]) => Programacao[]) => {
    setItens(fn);
    setSujo(true);
  };
  const abrir = (q: QuadroAvisos | null) => {
    setAtualId(q?.id);
    setBase(q?.base ?? props.baseNova);
    setItens(q?.itens ?? []);
    setColado("");
    setSujo(false);
    setMsg(null);
  };

  const texto = useMemo(() => textoDosAvisos(itens), [itens]);

  // Programações com escala de mídia, agrupadas pela semana da escala onde caem.
  const porSemana = useMemo(() => {
    const grupos = new Map<string, { inicio: string; semana?: SemanaResumo; itens: Programacao[] }>();
    for (const p of ordenar(itens).filter((p) => p.escala && p.texto.trim())) {
      const semana = props.semanas.find((s) => s.status !== "fechada" && s.inicio <= p.data && p.data <= somarDias(s.inicio, 6));
      const inicio = semana?.inicio ?? somarDias(p.data, -diaDaSemana(p.data));
      const g = grupos.get(inicio) ?? { inicio, semana, itens: [] };
      g.itens.push(p);
      grupos.set(inicio, g);
    }
    // Quais já estão na escala (mesmo nome no mesmo dia).
    return [...grupos.values()].map((g) => {
      const existentes = new Set(g.semana ? sugestoesParaSemana(g.itens, g.semana.inicio, g.semana.cultos).filter((s) => s.jaExiste).map((s) => s.id) : []);
      return { ...g, existentes, faltam: g.itens.filter((p) => !existentes.has(p.id)).length };
    });
  }, [itens, props.semanas]);

  async function gravar(): Promise<boolean> {
    const r = await salvarAvisos({ id: atualId, base, itens });
    if (!r.ok) {
      setMsg({ texto: r.erro });
      return false;
    }
    setAtualId(r.quadro.id);
    setItens(r.quadro.itens);
    setQuadros((qs) => [r.quadro, ...qs.filter((q) => q.id !== r.quadro.id)].sort((a, b) => b.base.localeCompare(a.base)));
    setSujo(false);
    return true;
  }

  return (
    <div className={`grid grid-cols-1 items-start gap-5 lg:grid-cols-[17rem_1fr] ${pendente ? "cursor-progress" : ""}`}>
      {/* ───── Avisos salvos ───── */}
      <aside className="cartao flex flex-col gap-2" aria-labelledby="titulo-salvos">
        <h2 id="titulo-salvos" className="text-lg font-black">
          Avisos salvos
        </h2>
        <button className="botao" onClick={() => abrir(null)}>
          + Novos avisos
        </button>
        {quadros.length === 0 && <p className="text-sm text-suave">Nenhum ainda.</p>}
        <ul className="flex flex-col gap-1">
          {quadros.map((q) => (
            <li key={q.id}>
              <button
                onClick={() => abrir(q)}
                aria-current={q.id === atualId}
                className={`w-full rounded-xl px-3 py-2 text-left text-sm transition ${q.id === atualId ? "bg-marca-solida font-bold text-white" : "hover:bg-fundo"}`}
              >
                Avisos de {rotuloCurto(q.base)}
                <span className={`block text-xs ${q.id === atualId ? "text-white/80" : "text-suave"}`}>
                  {q.itens.length} programaç{q.itens.length === 1 ? "ão" : "ões"} · {q.itens.filter((p) => p.escala).length} com escala
                </span>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <div className="flex min-w-0 flex-col gap-5">
        {msg && (
          <div role="alert" className={`flex items-start justify-between gap-3 rounded-xl border p-3 text-sm font-semibold ${msg.ok ? "border-borda bg-superficie" : "border-marca text-marca"}`}>
            <span>{msg.texto}</span>
            <button className="opacity-60 hover:opacity-100" onClick={() => setMsg(null)} aria-label="Fechar aviso">
              ✕
            </button>
          </div>
        )}

        {/* ───── Colar do WhatsApp ───── */}
        <section className="cartao flex flex-col gap-3" aria-labelledby="titulo-colar">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="titulo-colar" className="text-lg font-black">
              {atualId ? `Avisos de ${rotuloLongo(base)}` : "Novos avisos"}
            </h2>
            <label className="rotulo">
              Dia em que os avisos são dados
              <input
                type="date"
                value={base}
                onChange={(e) => {
                  if (!ehData(e.target.value)) return;
                  setBase(e.target.value);
                  setSujo(true);
                }}
                className="campo"
              />
            </label>
          </div>
          <label className="rotulo">
            Colar o texto do WhatsApp <span className="font-normal text-suave">(opcional: uma linha por programação, ex.: “- QUARTA: Quarta Profética”)</span>
            <textarea
              value={colado}
              onChange={(e) => setColado(e.target.value)}
              rows={5}
              placeholder={"AVISOS:\n- QUARTA: Quarta Profética\n- SÁBADO: Culto\n- DOMINGO: Culto da Família"}
              className="campo campo-cresce font-mono text-sm"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button
              className="botao-secundario"
              disabled={!colado.trim()}
              onClick={() => {
                const { itens: lidos, ignoradas } = lerTextoAvisos(colado, base, id);
                if (!lidos.length) return setMsg({ texto: "Não achei nenhuma linha com dia da semana (ex.: “QUARTA: Culto”)." });
                mudar(() => lidos);
                setColado("");
                setMsg({
                  ok: true,
                  texto: `${lidos.length} programaç${lidos.length === 1 ? "ão lida" : "ões lidas"}. Confira as datas e quais têm escala de mídia, e salve.${ignoradas.length ? ` Linhas sem dia da semana ficaram de fora: ${ignoradas.join(" · ")}` : ""}`,
                });
              }}
            >
              Ler texto
            </button>
            <span className="text-xs text-suave">Cada dia vai para a próxima data depois de {rotuloCurto(base)}.</span>
          </div>
        </section>

        {/* ───── Programações ───── */}
        <section className="cartao flex flex-col gap-3" aria-labelledby="titulo-prog">
          <h2 id="titulo-prog" className="text-lg font-black">
            Programações
          </h2>
          {itens.length === 0 && <p className="text-sm text-suave">Cole o texto acima ou adicione uma por uma.</p>}
          <ul className="flex flex-col gap-2">
            {itens.map((p) => (
              <li key={p.id} className="grid grid-cols-[auto_1fr_auto] items-center gap-2 rounded-xl border border-borda p-2 sm:grid-cols-[10.5rem_1fr_5.5rem_auto_auto]">
                <label className="flex flex-col text-xs font-bold text-marca">
                  {nomeDoDia(p.data)}
                  <input
                    type="date"
                    value={p.data}
                    aria-label="Data"
                    onChange={(e) => ehData(e.target.value) && mudar((xs) => xs.map((x) => (x.id === p.id ? { ...x, data: e.target.value } : x)))}
                    className="campo py-1.5 text-sm font-normal text-texto"
                  />
                </label>
                <input
                  value={p.texto}
                  aria-label="Programação"
                  placeholder="Ex.: Culto da Família"
                  onChange={(e) => mudar((xs) => xs.map((x) => (x.id === p.id ? { ...x, texto: e.target.value } : x)))}
                  className="campo min-w-0"
                />
                <input
                  value={p.hora}
                  aria-label="Hora"
                  placeholder="19h"
                  onChange={(e) => mudar((xs) => xs.map((x) => (x.id === p.id ? { ...x, hora: e.target.value } : x)))}
                  className="campo col-start-1 sm:col-start-auto"
                />
                <label className="col-span-1 flex items-center gap-2 text-sm font-semibold whitespace-nowrap" title="Vira culto sugerido na escala">
                  <input
                    type="checkbox"
                    checked={p.escala}
                    onChange={(e) => mudar((xs) => xs.map((x) => (x.id === p.id ? { ...x, escala: e.target.checked } : x)))}
                    className="size-4 accent-marca"
                  />
                  🎬 Escala de mídia
                </label>
                <button
                  className="botao-secundario px-3"
                  aria-label={`Remover ${p.texto || "programação"}`}
                  onClick={() => mudar((xs) => xs.filter((x) => x.id !== p.id))}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <button
              className="botao-secundario"
              onClick={() => {
                const ultima = ordenar(itens).at(-1)?.data ?? somarDias(base, 1);
                mudar((xs) => [...xs, { id: id(), data: ultima, texto: "", hora: "", escala: false }]);
              }}
            >
              + Programação
            </button>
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
            {atualId && (
              <button
                className="botao-secundario ml-auto"
                disabled={pendente}
                onClick={() => {
                  if (!confirm("Apagar estes avisos? As escalas já montadas não mudam.")) return;
                  iniciar(async () => {
                    const r = await apagarAvisos(atualId);
                    if (!r.ok) return setMsg({ texto: r.erro ?? "Não deu para apagar." });
                    const resto = quadros.filter((q) => q.id !== atualId);
                    setQuadros(resto);
                    abrir(resto[0] ?? null);
                  });
                }}
              >
                Apagar
              </button>
            )}
          </div>
        </section>

        {/* ───── Sugestão para a escala ───── */}
        {porSemana.length > 0 && (
          <section className="cartao flex flex-col gap-3" aria-labelledby="titulo-sugestao">
            <div>
              <h2 id="titulo-sugestao" className="text-lg font-black">
                📋 Sugestão para a escala
              </h2>
              <p className="text-sm text-suave">
                As programações com 🎬 viram cultos na escala, já com as vagas do culto parecido mais recente. Depois é só marcar quem pode e sortear.
              </p>
            </div>
            {porSemana.map((g) => (
              <div key={g.inicio} className="flex flex-col gap-2 rounded-xl border border-borda p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-bold">
                    Semana de {ddmm(g.inicio)} a {ddmm(somarDias(g.inicio, 6))}
                    {g.semana && (
                      <span className="ml-2 text-xs font-semibold text-suave">
                        (escala já criada{g.faltam ? "" : " · tudo já está nela"})
                      </span>
                    )}
                  </p>
                  <p className="text-sm text-suave">
                    {g.itens.map((p) => `${g.existentes.has(p.id) ? "✓ " : ""}${p.texto} (${rotuloCurto(p.data)}${p.hora ? ` · ${p.hora}` : ""})`).join(" · ")}
                  </p>
                </div>
                <button
                  className={`${g.semana && (!g.faltam || g.semana.status !== "rascunho") ? "botao-secundario" : "botao"} shrink-0`}
                  disabled={pendente}
                  onClick={() =>
                    iniciar(async () => {
                      if (sujo && !(await gravar())) return;
                      const r = await montarEscalaDosAvisos(g.inicio);
                      if (r && !r.ok) setMsg({ texto: r.erro });
                    })
                  }
                >
                  {!g.semana ? "Criar a escala da semana" : g.faltam && g.semana.status === "rascunho" ? "Adicionar na escala" : "Abrir a escala"}
                </button>
              </div>
            ))}
          </section>
        )}

        {/* ───── Texto para o grupo ───── */}
        {itens.some((p) => p.texto.trim()) && (
          <section className="cartao flex flex-col gap-3" aria-labelledby="titulo-texto">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="titulo-texto" className="text-lg font-black">
                Texto dos avisos
              </h2>
              <div className="flex gap-2">
                <button
                  className="botao-secundario"
                  onClick={async () => {
                    await navigator.clipboard.writeText(texto);
                    setCopiado(true);
                    setTimeout(() => setCopiado(false), 2000);
                  }}
                >
                  {copiado ? "Copiado ✓" : "Copiar"}
                </button>
                <a className="botao-secundario" href={`https://wa.me/?text=${encodeURIComponent(texto)}`} target="_blank" rel="noreferrer">
                  📲 WhatsApp
                </a>
              </div>
            </div>
            <pre className="rounded-xl border border-borda bg-fundo p-3 font-sans text-sm whitespace-pre-wrap">{texto}</pre>
          </section>
        )}
      </div>
    </div>
  );
}

