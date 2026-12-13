"use client";
import { useState, useTransition } from "react";
import type { Funcao, Voluntario } from "@/lib/dados/escala.ts";
import { DIAS_CURTOS, hoje, rotuloCurto } from "@/lib/escala/datas.ts";
import { apagarFuncao, editarFuncao, editarVoluntario, novaFuncao, novoVoluntario, type Dados } from "./actions";

type Perm = { criarVoluntario: boolean; editarVoluntario: boolean; gerenciarFuncoes: boolean };
type Resposta = ({ ok: true } & Dados) | { ok: false; erro: string };

export function Cadastro({ inicial, perm }: { inicial: Dados; perm: Perm }) {
  const [dados, setDados] = useState(inicial);
  const [erro, setErro] = useState("");
  const [pendente, iniciar] = useTransition();
  const [verInativos, setVerInativos] = useState(false);

  const exec = (acao: () => Promise<Resposta>, depois?: () => void) =>
    iniciar(async () => {
      const r = await acao();
      if (r.ok) {
        setDados({ voluntarios: r.voluntarios, funcoes: r.funcoes });
        setErro("");
        depois?.();
      } else setErro(r.erro);
    });

  const ativos = dados.voluntarios.filter((v) => v.ativo);
  const inativos = dados.voluntarios.filter((v) => !v.ativo);

  return (
    <div className={`flex flex-col gap-5 ${pendente ? "cursor-progress" : ""}`}>
      {erro && (
        <div role="alert" className="flex items-start justify-between gap-3 rounded-xl border border-marca bg-fundo p-3 text-sm font-semibold text-marca">
          <span>{erro}</span>
          <button className="shrink-0 opacity-60 hover:opacity-100" onClick={() => setErro("")} aria-label="Fechar aviso">
            ✕
          </button>
        </div>
      )}

      <Funcoes funcoes={dados.funcoes} podeGerenciar={perm.gerenciarFuncoes} pendente={pendente} exec={exec} />

      <section className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-black">Voluntários</h2>
          <span className="text-sm text-suave">{ativos.length} ativos</span>
        </div>
        {perm.criarVoluntario && <NovoVoluntario funcoes={dados.funcoes} pendente={pendente} exec={exec} />}
        {ativos.length === 0 && <p className="text-sm text-suave">Nenhum voluntário ativo ainda.</p>}
        <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2 2xl:grid-cols-3">
        {ativos.map((v) => (
          <LinhaVoluntario key={v.id} v={v} funcoes={dados.funcoes} podeEditar={perm.editarVoluntario} pendente={pendente} exec={exec} />
        ))}
        </div>
        {inativos.length > 0 && (
          <button className="self-start text-sm font-semibold text-suave hover:text-marca" onClick={() => setVerInativos((x) => !x)}>
            {verInativos ? "Esconder" : "Mostrar"} inativos ({inativos.length})
          </button>
        )}
        {verInativos &&
          inativos.map((v) => (
            <LinhaVoluntario key={v.id} v={v} funcoes={dados.funcoes} podeEditar={perm.editarVoluntario} pendente={pendente} exec={exec} />
          ))}
      </section>
    </div>
  );
}

type Exec = (acao: () => Promise<Resposta>, depois?: () => void) => void;

function Funcoes({ funcoes, podeGerenciar, pendente, exec }: { funcoes: Funcao[]; podeGerenciar: boolean; pendente: boolean; exec: Exec }) {
  const [emoji, setEmoji] = useState("");
  const [nome, setNome] = useState("");
  const [editando, setEditando] = useState<string | null>(null);

  return (
    <section className="cartao flex flex-col gap-3">
      <div>
        <h2 className="text-lg font-black">Funções</h2>
        <p className="text-sm text-suave">
          {podeGerenciar ? "As vagas da semana são escolhidas desta lista." : "Lista definida pelo Admin. As vagas da semana usam estas funções."}
        </p>
      </div>
      {funcoes.length === 0 && <p className="text-sm text-suave">Nenhuma função cadastrada ainda{podeGerenciar ? " — comece abaixo (ex.: 🖥️ Projeção)." : "."}</p>}
      <div className="flex flex-col gap-2">
        {funcoes.map((f) =>
          editando === f.id ? (
            <FormFuncao
              key={f.id}
              inicial={f}
              pendente={pendente}
              aoSalvar={(e, n) => exec(() => editarFuncao(f.id, e, n), () => setEditando(null))}
              aoCancelar={() => setEditando(null)}
            />
          ) : (
            <div key={f.id} className="flex items-center justify-between gap-2 rounded-xl border border-borda bg-fundo/40 px-3 py-2">
              <span className="font-semibold">
                <span className="mr-2 text-lg">{f.emoji}</span>
                {f.nome}
              </span>
              {podeGerenciar && (
                <div className="flex gap-1">
                  <button className="botao-secundario !min-h-9 !px-3 !py-1 text-xs" disabled={pendente} onClick={() => setEditando(f.id)}>
                    Editar
                  </button>
                  <button
                    className="botao-secundario !min-h-9 !px-3 !py-1 text-xs"
                    disabled={pendente}
                    onClick={() =>
                      confirm(`Remover a função "${f.nome}"? Ela sai dos voluntários; vagas já criadas continuam com o emoji.`) &&
                      exec(() => apagarFuncao(f.id))
                    }
                  >
                    Remover
                  </button>
                </div>
              )}
            </div>
          ),
        )}
      </div>
      {podeGerenciar && editando === null && (
        <FormFuncao
          inicial={{ emoji, nome }}
          controlado={{ setEmoji, setNome }}
          pendente={pendente}
          aoSalvar={(e, n) =>
            exec(
              () => novaFuncao(e, n),
              () => {
                setEmoji("");
                setNome("");
              },
            )
          }
        />
      )}
    </section>
  );
}

function FormFuncao(props: {
  inicial: { emoji: string; nome: string };
  controlado?: { setEmoji: (s: string) => void; setNome: (s: string) => void };
  pendente: boolean;
  aoSalvar: (emoji: string, nome: string) => void;
  aoCancelar?: () => void;
}) {
  const [emojiLocal, setEmojiLocal] = useState(props.inicial.emoji);
  const [nomeLocal, setNomeLocal] = useState(props.inicial.nome);
  const emoji = props.controlado ? props.inicial.emoji : emojiLocal;
  const nome = props.controlado ? props.inicial.nome : nomeLocal;
  const setEmoji = props.controlado?.setEmoji ?? setEmojiLocal;
  const setNome = props.controlado?.setNome ?? setNomeLocal;
  return (
    <form
      className="flex flex-wrap gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        props.aoSalvar(emoji, nome);
      }}
    >
      <input value={emoji} onChange={(e) => setEmoji(e.target.value)} placeholder="🖥️" aria-label="Emoji da função" className="campo w-20 text-center text-lg" />
      <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome (ex.: Projeção)" aria-label="Nome da função" className="campo min-w-40 flex-1" />
      <button type="submit" className={props.aoCancelar ? "botao" : "botao-secundario"} disabled={props.pendente || !emoji.trim() || !nome.trim()}>
        {props.aoCancelar ? "Salvar" : "+ Função"}
      </button>
      {props.aoCancelar && (
        <button type="button" className="botao-secundario" onClick={props.aoCancelar}>
          Cancelar
        </button>
      )}
    </form>
  );
}

/** Pílulas para marcar quais funções a pessoa faz. */
function EscolhaFuncoes({ funcoes, marcadas, aoTrocar, desativado }: { funcoes: Funcao[]; marcadas: string[]; aoTrocar: (ids: string[]) => void; desativado?: boolean }) {
  if (!funcoes.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {funcoes.map((f) => {
        const on = marcadas.includes(f.id);
        return (
          <button
            key={f.id}
            type="button"
            disabled={desativado}
            aria-pressed={on}
            onClick={() => aoTrocar(on ? marcadas.filter((x) => x !== f.id) : [...marcadas, f.id])}
            className={`min-h-9 rounded-full border px-3 py-1 text-sm font-semibold transition ${
              on ? "border-marca-solida bg-marca-solida text-white" : "border-borda bg-superficie text-suave hover:text-texto"
            }`}
          >
            {f.emoji} {f.nome}
          </button>
        );
      })}
    </div>
  );
}

function NovoVoluntario({ funcoes, pendente, exec }: { funcoes: Funcao[]; pendente: boolean; exec: Exec }) {
  const [nome, setNome] = useState("");
  const [habilidades, setHabilidades] = useState<string[]>([]);
  return (
    <form
      className="cartao flex flex-col gap-3 border-dashed"
      onSubmit={(e) => {
        e.preventDefault();
        exec(
          () => novoVoluntario(nome, habilidades),
          () => {
            setNome("");
            setHabilidades([]);
          },
        );
      }}
    >
      <div className="flex gap-2">
        <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome do voluntário" aria-label="Nome do novo voluntário" className="campo min-w-0 flex-1" />
        <button type="submit" className="botao" disabled={pendente || !nome.trim()}>
          Adicionar
        </button>
      </div>
      {funcoes.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-suave">Funções que faz (nenhuma = qualquer uma):</span>
          <EscolhaFuncoes funcoes={funcoes} marcadas={habilidades} aoTrocar={setHabilidades} />
        </div>
      )}
    </form>
  );
}

function LinhaVoluntario({ v, funcoes, podeEditar, pendente, exec }: { v: Voluntario; funcoes: Funcao[]; podeEditar: boolean; pendente: boolean; exec: Exec }) {
  const validas = v.habilidades.filter((h) => funcoes.some((f) => f.id === h));
  const proximasFaltas = (v.indisponivel ?? []).filter((x) => x.data >= hoje());
  return (
    <article className={`cartao flex flex-col gap-3 !py-4 ${v.ativo ? "" : "opacity-60"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* textarea que cresce com o texto: nomes longos quebram linha no celular em vez de cortar */}
        <textarea
          key={v.nome}
          rows={1}
          defaultValue={v.nome}
          disabled={!podeEditar || pendente}
          aria-label={`Nome de ${v.nome}`}
          className="campo campo-cresce min-w-0 flex-1 basis-full font-bold [field-sizing:content] sm:basis-48"
          onBlur={(e) => {
            const nome = e.target.value.replace(/\s+/g, " ").trim();
            if (nome && nome !== v.nome) exec(() => editarVoluntario(v.id, { nome }));
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.currentTarget.blur();
            }
          }}
        />
        {podeEditar && (
          <button
            className="botao-secundario"
            disabled={pendente}
            onClick={() =>
              v.ativo
                ? confirm(`Desativar ${v.nome}? A pessoa some das próximas escalas, mas o histórico fica.`) && exec(() => editarVoluntario(v.id, { ativo: false }))
                : exec(() => editarVoluntario(v.id, { ativo: true }))
            }
          >
            {v.ativo ? "Desativar" : "Reativar"}
          </button>
        )}
      </div>
      {funcoes.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-suave">{validas.length ? "Faz:" : "Faz qualquer função (nenhuma marcada)"}</span>
          <EscolhaFuncoes
            funcoes={funcoes}
            marcadas={validas}
            desativado={!podeEditar || pendente}
            aoTrocar={(ids) => exec(() => editarVoluntario(v.id, { habilidades: ids }))}
          />
        </div>
      )}
      <label className="flex flex-col gap-1.5 text-xs font-semibold text-suave">
        📲 WhatsApp (opcional — para mandar lembrete individual pela escala)
        <input
          key={v.telefone ?? ""}
          type="tel"
          inputMode="tel"
          defaultValue={v.telefone ? `(${v.telefone.slice(0, 2)}) ${v.telefone.slice(2, -4)}-${v.telefone.slice(-4)}` : ""}
          disabled={!podeEditar || pendente}
          placeholder="(86) 99999-9999"
          className="campo max-w-56 text-sm font-normal text-texto"
          onBlur={(e) => {
            const tel = e.target.value.replace(/\D/g, "");
            if (tel !== (v.telefone ?? "")) exec(() => editarVoluntario(v.id, { telefone: e.target.value }));
          }}
        />
      </label>
      {proximasFaltas.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-suave">Avisou que não pode:</span>
          <ul className="flex flex-wrap gap-1.5">
            {proximasFaltas.map((x) => (
              <li key={x.data} className="inline-flex items-center gap-1 rounded-full border border-borda bg-superficie py-0.5 pr-1 pl-2.5 text-xs font-bold" title={x.motivo || undefined}>
                ⛔ {rotuloCurto(x.data)}
                {x.motivo && <span className="max-w-40 truncate font-normal text-suave">· {x.motivo}</span>}
                {podeEditar && (
                  <button
                    type="button"
                    className="rounded-full px-1.5 text-suave hover:text-marca"
                    aria-label={`Tirar ${rotuloCurto(x.data)} das datas em que ${v.nome} não pode`}
                    disabled={pendente}
                    onClick={() => exec(() => editarVoluntario(v.id, { tirarIndisponivel: [x.data] }))}
                  >
                    ✕
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-semibold text-suave">
          {v.diasHabituais?.length ? "Costuma servir:" : "Dias habituais (opcional — usados no botão “Marcar pelos dias habituais”)"}
        </span>
        <div className="flex flex-wrap gap-1">
          {DIAS_CURTOS.map((d, i) => {
            const on = v.diasHabituais?.includes(i) ?? false;
            return (
              <button
                key={d}
                type="button"
                disabled={!podeEditar || pendente}
                aria-pressed={on}
                aria-label={`${on ? "Desmarcar" : "Marcar"} ${d}`}
                onClick={() =>
                  exec(() => editarVoluntario(v.id, { diasHabituais: on ? (v.diasHabituais ?? []).filter((x) => x !== i) : [...(v.diasHabituais ?? []), i] }))
                }
                className={`min-h-9 min-w-11 rounded-full border px-2 py-1 text-xs font-bold transition ${
                  on ? "border-texto bg-texto text-fundo" : "border-borda bg-superficie text-suave hover:text-texto"
                }`}
              >
                {d}
              </button>
            );
          })}
        </div>
      </div>
    </article>
  );
}
