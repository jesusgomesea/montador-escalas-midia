"use client";
import { useState, useTransition } from "react";
import type { Funcao, Voluntario } from "@/lib/dados/escala.ts";
import { MOMENTOS, nomeMomento, totalItens, type Checklist } from "@/lib/escala/checklist.ts";
import { DIAS_CURTOS, hoje, rotuloCurto } from "@/lib/escala/datas.ts";
import { Icone } from "../icones";
import { Alerta, Secao } from "../secao";
import { apagarFuncao, editarChecklist, editarFuncao, editarVoluntario, novaFuncao, novoVoluntario, type Dados } from "./actions";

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
    <div className={pendente ? "cursor-progress" : ""}>
      {erro && <Alerta texto={erro} erro aoFechar={() => setErro("")} />}

      {perm.criarVoluntario && (
        <Secao titulo="Novo voluntário">
          <NovoVoluntario funcoes={dados.funcoes} pendente={pendente} exec={exec} />
        </Secao>
      )}

      <Secao titulo="Equipe" apoio={`${ativos.length} ativos. Toque no nome para ver e editar.`}>
        {ativos.length === 0 && <p className="apoio">Nenhum voluntário ativo ainda.</p>}
        <div className="lista">
          {ativos.map((v) => (
            <LinhaVoluntario key={v.id} v={v} funcoes={dados.funcoes} podeEditar={perm.editarVoluntario} pendente={pendente} exec={exec} />
          ))}
        </div>
        {inativos.length > 0 && (
          <button className="botao-texto mt-4" onClick={() => setVerInativos((x) => !x)}>
            {verInativos ? "Esconder" : "Mostrar"} inativos ({inativos.length})
          </button>
        )}
        {verInativos && (
          <div className="lista mt-2">
            {inativos.map((v) => (
              <LinhaVoluntario key={v.id} v={v} funcoes={dados.funcoes} podeEditar={perm.editarVoluntario} pendente={pendente} exec={exec} />
            ))}
          </div>
        )}
      </Secao>

      <Funcoes funcoes={dados.funcoes} podeGerenciar={perm.gerenciarFuncoes} pendente={pendente} exec={exec} />
    </div>
  );
}

type Exec = (acao: () => Promise<Resposta>, depois?: () => void) => void;

function Funcoes({ funcoes, podeGerenciar, pendente, exec }: { funcoes: Funcao[]; podeGerenciar: boolean; pendente: boolean; exec: Exec }) {
  const [emoji, setEmoji] = useState("");
  const [nome, setNome] = useState("");
  const [editando, setEditando] = useState<string | null>(null);
  const [checklist, setChecklist] = useState<string | null>(null); // função com o checklist aberto

  return (
    <Secao titulo="Funções" apoio={podeGerenciar ? "As vagas da semana são escolhidas desta lista." : "Lista definida pelo Admin. As vagas da semana usam estas funções."}>
      {funcoes.length === 0 && <p className="apoio">Nenhuma função cadastrada ainda{podeGerenciar ? " — comece abaixo (ex.: 🖥️ Projeção)." : "."}</p>}
      <div className="lista">
        {funcoes.map((f) =>
          editando === f.id ? (
            <div key={f.id} className="py-3 first:pt-0">
            <FormFuncao
              inicial={f}
              pendente={pendente}
              aoSalvar={(e, n) => exec(() => editarFuncao(f.id, e, n), () => setEditando(null))}
              aoCancelar={() => setEditando(null)}
            />
            </div>
          ) : (
            <div key={f.id} className="py-2.5 first:pt-0">
            <div className="flex flex-wrap items-center justify-between gap-x-5">
              <span className="font-semibold">
                <span className="mr-2 text-lg">{f.emoji}</span>
                {f.nome}
              </span>
              <div className="flex gap-5">
              {(podeGerenciar || totalItens(f.checklist) > 0) && (
                <button className="botao-texto" aria-expanded={checklist === f.id} onClick={() => setChecklist((x) => (x === f.id ? null : f.id))}>
                  Checklist{totalItens(f.checklist) > 0 && ` (${totalItens(f.checklist)})`}
                </button>
              )}
              {podeGerenciar && (
                <>
                  <button className="botao-texto" disabled={pendente} onClick={() => setEditando(f.id)}>
                    Editar
                  </button>
                  <button
                    className="botao-texto"
                    disabled={pendente}
                    onClick={() =>
                      confirm(`Remover a função "${f.nome}"? Ela sai dos voluntários; vagas já criadas continuam com o emoji.`) &&
                      exec(() => apagarFuncao(f.id))
                    }
                  >
                    Remover
                  </button>
                </>
              )}
              </div>
            </div>
            {checklist === f.id && (
              <ChecklistDaFuncao
                funcao={f}
                podeEditar={podeGerenciar}
                pendente={pendente}
                aoSalvar={(c) => exec(() => editarChecklist(f.id, c), () => setChecklist(null))}
              />
            )}
            </div>
          ),
        )}
      </div>
      {podeGerenciar && editando === null && (
        <div className="mt-2 border-t border-borda pt-5">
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
        </div>
      )}
    </Secao>
  );
}

/** O passo a passo da função: três listas, um item por linha. Aparece para o voluntário na vaga dele. */
function ChecklistDaFuncao({ funcao, podeEditar, pendente, aoSalvar }: { funcao: Funcao; podeEditar: boolean; pendente: boolean; aoSalvar: (c: Checklist) => void }) {
  const [texto, setTexto] = useState(() => MOMENTOS.map((m) => (funcao.checklist?.[m] ?? []).join("\n")));
  if (!podeEditar)
    return (
      <div className="grid grid-cols-1 gap-5 pt-3 pb-4 sm:grid-cols-3">
        {MOMENTOS.filter((m) => funcao.checklist?.[m].length).map((m) => (
          <div key={m}>
            <p className="text-sm font-semibold text-suave">{nomeMomento[m]}</p>
            <ul className="mt-1 list-disc pl-4 text-[0.9375rem]">
              {funcao.checklist![m].map((i) => (
                <li key={i}>{i}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    );
  return (
    <form
      className="flex flex-col gap-4 pt-3 pb-5"
      onSubmit={(e) => {
        e.preventDefault();
        const [antes, durante, depois] = texto.map((t) => t.split("\n"));
        aoSalvar({ antes, durante, depois });
      }}
    >
      <p className="apoio">Um item por linha. Aparece para quem serve em {funcao.nome}, dentro de Minha escala.</p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {MOMENTOS.map((m, i) => (
          <label key={m} className="rotulo">
            {nomeMomento[m]}
            <textarea
              rows={6}
              value={texto[i]}
              onChange={(e) => setTexto((t) => t.map((x, j) => (j === i ? e.target.value : x)))}
              placeholder={["Ex.: Ligar e testar", "Ex.: Acompanhar o roteiro", "Ex.: Desligar e guardar"][i]}
              className="campo text-[0.9375rem]"
            />
          </label>
        ))}
      </div>
      <button type="submit" className="botao self-start" disabled={pendente}>
        Salvar checklist
      </button>
    </form>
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
      className="flex flex-wrap gap-3"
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
    <div className="flex flex-wrap gap-2">
      {funcoes.map((f) => {
        const on = marcadas.includes(f.id);
        return (
          <button
            key={f.id}
            type="button"
            disabled={desativado}
            aria-pressed={on}
            onClick={() => aoTrocar(on ? marcadas.filter((x) => x !== f.id) : [...marcadas, f.id])}
            className="opcao"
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
      className="flex flex-col gap-5"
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
      <div className="flex gap-3">
        <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome do voluntário" aria-label="Nome do novo voluntário" className="campo min-w-0 flex-1" />
        <button type="submit" className="botao" disabled={pendente || !nome.trim()}>
          Adicionar
        </button>
      </div>
      {funcoes.length > 0 && (
        <div className="flex flex-col gap-2.5">
          <span className="text-sm text-suave">Funções que faz (nenhuma = qualquer uma)</span>
          <EscolhaFuncoes funcoes={funcoes} marcadas={habilidades} aoTrocar={setHabilidades} />
        </div>
      )}
    </form>
  );
}

function LinhaVoluntario({ v, funcoes, podeEditar, pendente, exec }: { v: Voluntario; funcoes: Funcao[]; podeEditar: boolean; pendente: boolean; exec: Exec }) {
  const validas = v.habilidades.filter((h) => funcoes.some((f) => f.id === h));
  const proximasFaltas = (v.indisponivel ?? []).filter((x) => x.data >= hoje());
  const treinando = funcoes.filter((f) => v.emTreinamento?.includes(f.id));
  const sabe = validas.length ? funcoes.filter((f) => validas.includes(f.id)).map((f) => f.nome).join(", ") : treinando.length ? "" : "Faz qualquer função";
  const resumo = [sabe, treinando.length ? `em treinamento: ${treinando.map((f) => f.nome).join(", ")}` : ""].filter(Boolean).join(" · ");
  const dias = (v.diasHabituais ?? []).map((d) => DIAS_CURTOS[d]).join(", ");
  return (
    <details className="[&:first-child>summary]:pt-0">
      <summary className="group grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-0.5 py-4 sm:grid-cols-[13rem_1fr_auto_auto]">
        <span className="titulo-item underline-offset-4 group-hover:underline">{v.nome}</span>
        <span className="apoio order-last col-span-2 sm:order-none sm:col-span-1">
          {resumo}
          {dias && ` · ${dias}`}
        </span>
        {proximasFaltas.length > 0 ? (
          <span className="hidden items-center gap-1 text-sm text-suave sm:inline-flex" title="Datas em que avisou que não pode">
            <Icone nome="proibido" className="size-4" />
            {proximasFaltas.length} data{proximasFaltas.length === 1 ? "" : "s"}
          </span>
        ) : (
          <span className="hidden sm:block" />
        )}
        <Icone nome="abre" className="seta-abre size-5 text-suave" />
      </summary>

      <div className="flex flex-col gap-7 pt-3 pb-9">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-[1fr_14rem]">
          <label className="rotulo">
            Nome
            {/* textarea que cresce com o texto: nomes longos quebram linha no celular em vez de cortar */}
            <textarea
              key={v.nome}
              rows={1}
              defaultValue={v.nome}
              disabled={!podeEditar || pendente}
              aria-label={`Nome de ${v.nome}`}
              className="campo campo-cresce [field-sizing:content]"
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
          </label>
          <label className="rotulo">
            <span>
              WhatsApp <span className="font-normal text-suave">(opcional)</span>
            </span>
            <input
              key={v.telefone ?? ""}
              type="tel"
              inputMode="tel"
              title="Para mandar lembrete individual pela escala"
              defaultValue={v.telefone ? `(${v.telefone.slice(0, 2)}) ${v.telefone.slice(2, -4)}-${v.telefone.slice(-4)}` : ""}
              disabled={!podeEditar || pendente}
              placeholder="(86) 99999-9999"
              className="campo"
              onBlur={(e) => {
                const tel = e.target.value.replace(/\D/g, "");
                if (tel !== (v.telefone ?? "")) exec(() => editarVoluntario(v.id, { telefone: e.target.value }));
              }}
            />
            <span className="text-sm font-normal text-suave">Para mandar lembrete individual pela escala</span>
          </label>
        </div>

        {funcoes.length > 0 && (
          <div className="flex flex-col gap-2.5">
            <span className="text-sm font-semibold">{validas.length ? "Funções que faz" : treinando.length ? "Funções que faz (nenhuma ainda)" : "Faz qualquer função (nenhuma marcada)"}</span>
            <EscolhaFuncoes
              funcoes={funcoes}
              marcadas={validas}
              desativado={!podeEditar || pendente}
              aoTrocar={(ids) => exec(() => editarVoluntario(v.id, { habilidades: ids }))}
            />
          </div>
        )}

        {funcoes.length > 0 && (
          <div className="flex flex-col gap-2.5">
            <span className="text-sm font-semibold">
              Em treinamento <span className="font-normal text-suave">(entra só acompanhado de quem já faz a função)</span>
            </span>
            <EscolhaFuncoes
              funcoes={funcoes.filter((f) => !validas.includes(f.id))}
              marcadas={treinando.map((f) => f.id)}
              desativado={!podeEditar || pendente}
              aoTrocar={(ids) => exec(() => editarVoluntario(v.id, { emTreinamento: ids }))}
            />
            {podeEditar && treinando.length > 0 && (
              <div className="flex flex-wrap gap-x-6">
                {treinando.map((f) => (
                  <button
                    key={f.id}
                    className="botao-texto"
                    disabled={pendente}
                    onClick={() => confirm(`${v.nome} já pode fazer ${f.nome} sem acompanhamento?`) && exec(() => editarVoluntario(v.id, { habilidades: [...validas, f.id] }))}
                  >
                    Concluir treinamento em {f.nome}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex flex-col gap-2.5">
          <span className="text-sm font-semibold">
            Dias habituais <span className="font-normal text-suave">(opcional — usados no botão “Marcar pelos dias habituais”)</span>
          </span>
          <div className="flex flex-wrap gap-2">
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
                  className="opcao"
                >
                  {d}
                </button>
              );
            })}
          </div>
        </div>

        {proximasFaltas.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Avisou que não pode</span>
            <ul className="flex flex-wrap gap-x-6">
              {proximasFaltas.map((x) => (
                <li key={x.data} className="inline-flex min-h-10 items-center gap-1.5 text-[0.9375rem]" title={x.motivo || undefined}>
                  <span className="font-semibold">{rotuloCurto(x.data)}</span>
                  {x.motivo && <span className="max-w-48 truncate text-suave">{x.motivo}</span>}
                  {podeEditar && (
                    <button
                      type="button"
                      className="botao-icone !size-8"
                      aria-label={`Tirar ${rotuloCurto(x.data)} das datas em que ${v.nome} não pode`}
                      disabled={pendente}
                      onClick={() => exec(() => editarVoluntario(v.id, { tirarIndisponivel: [x.data] }))}
                    >
                      <Icone nome="fechar" className="size-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {podeEditar && (
          <button
            className="botao-secundario self-start"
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
    </details>
  );
}
