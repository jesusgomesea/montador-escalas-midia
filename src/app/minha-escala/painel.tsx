"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Checklist } from "@/lib/escala/checklist.ts";
import { diasEntre, rotuloLongo } from "@/lib/escala/datas.ts";
import { Icone } from "../icones";
import { Alerta, Secao, SeloEvento } from "../secao";
import { ChecklistFuncao } from "./checklist-funcao";
import { cancelarPedido, confirmarMinhaVaga, marcarDisponivel, pedirTroca, salvarIndisponibilidade } from "./actions";

export type ItemVaga = {
  chave: string;
  semanaId: string;
  cultoId: string;
  vagaId: string;
  escala: string;
  evento: boolean;
  quando: string;
  hoje: boolean;
  confirmada: boolean;
  culto: string;
  turno: string;
  rotulo: string;
  nomeFuncao: string;
  aprendiz?: boolean;
  acompanhante?: string;
  checklist?: Checklist;
  colegas: { rotulo: string; nome: string }[];
};
export type ItemPedido = {
  id: string;
  semanaId: string;
  vagaChave: string;
  status: "pendente" | "aceito" | "recusado";
  onde: string;
  motivo: string;
  substituto: string | null;
};
export type CultoDisponivel = { id: string; titulo: string; turno: string; quando: string; marcado: boolean; bloqueado?: string };
export type DataIndisponivel = { data: string; motivo: string };
type EmMontagem = { id: string; titulo: string; evento: boolean; quando: string; cultos: CultoDisponivel[] };

export function PainelVoluntario({
  vagas,
  pedidos,
  emMontagem,
  podeDisponibilidade,
  podeTroca,
  indisponivel,
}: {
  vagas: ItemVaga[];
  pedidos: ItemPedido[];
  emMontagem: EmMontagem[];
  podeDisponibilidade: boolean;
  podeTroca: boolean;
  indisponivel: DataIndisponivel[];
}) {
  const router = useRouter();
  const [aviso, setAviso] = useState<{ texto: string; erro?: boolean } | null>(null);
  const [pendente, iniciar] = useTransition();

  function rodar(acao: () => Promise<{ ok: true } | { ok: false; erro: string }>, sucesso?: string, depois?: () => void) {
    iniciar(async () => {
      const r = await acao();
      if (r.ok) {
        setAviso(sucesso ? { texto: sucesso } : null);
        depois?.();
        router.refresh();
      } else setAviso({ texto: r.erro, erro: true });
    });
  }

  const pedidoDaVaga = new Map(pedidos.filter((p) => p.status === "pendente").map((p) => [p.vagaChave, p]));
  const resolvidos = pedidos.filter((p) => p.status !== "pendente");

  return (
    <div className={pendente ? "cursor-progress" : ""}>
      {aviso && <Alerta texto={aviso.texto} erro={aviso.erro} aoFechar={() => setAviso(null)} />}

      {/* ───── Próximas escalas ───── */}
      <Secao
        titulo="Quando você serve"
        apoio="Escalas publicadas pelos líderes."
        acao={
          vagas.length > 0 && (
            <a href="/minha-escala/agenda" download className="botao-secundario">
              <Icone nome="calendario" />
              Adicionar à minha agenda
            </a>
          )
        }
      >
        {vagas.length === 0 && <p className="apoio">Você não está em nenhuma escala publicada agora. Quando os líderes publicarem, aparece aqui.</p>}
        <div className="lista">
        {vagas.map((v) => (
          <CartaoVaga
            key={v.chave}
            v={v}
            pedido={pedidoDaVaga.get(v.chave)}
            podeTroca={podeTroca}
            pendente={pendente}
            pedir={(motivo, fechar) =>
              iniciar(async () => {
                const r = await pedirTroca(v.semanaId, v.cultoId, v.vagaId, motivo);
                if (!r.ok) return setAviso({ texto: r.erro, erro: true });
                setAviso({
                  texto: r.substituto
                    ? `Pronto! ${r.substituto} entrou no seu lugar e os líderes foram avisados.`
                    : "Ninguém marcado pode substituir agora, então os líderes receberam seu pedido e vão resolver.",
                });
                fechar();
                router.refresh();
              })
            }
            cancelar={(p) => rodar(() => cancelarPedido(p.semanaId, p.id), "Pedido cancelado: você continua na escala.")}
            confirmar={(sim) =>
              rodar(() => confirmarMinhaVaga(v.semanaId, v.vagaId, sim), sim ? "Obrigado! Os líderes já veem que você confirmou." : undefined)
            }
          />
        ))}
        </div>
      </Secao>

      {resolvidos.length > 0 && (
        <Secao titulo="Seus pedidos de troca">
          <ul className="lista">
            {resolvidos.map((p) => (
              <li key={p.id} className="flex flex-col gap-1 py-4 first:pt-0">
                <p className="titulo-item">{p.onde}</p>
                {p.status === "aceito" ? (
                  <p className="apoio">Troca feita{p.substituto ? `: ${p.substituto} entrou no seu lugar.` : ". A vaga ficou com os líderes."}</p>
                ) : (
                  <p className="text-[0.9375rem] font-semibold text-marca">Pedido recusado: você continua na escala. Fale com um líder.</p>
                )}
              </li>
            ))}
          </ul>
        </Secao>
      )}

      {/* ───── Disponibilidade ───── */}
      {podeDisponibilidade && (
        <Secao
          titulo="Quando você pode servir?"
          apoio="Escalas que os líderes ainda estão montando. Toque nos cultos em que você pode: o sorteio só escolhe entre quem marcou."
        >
          {emMontagem.length === 0 && <p className="apoio">Nenhuma escala em montagem agora.</p>}
          <div className="flex flex-col gap-10">
            {emMontagem.map((s) => (
              <Disponibilidade
                key={s.id}
                s={s}
                aoMudar={(cultoId, marcado, desfazer) =>
                  iniciar(async () => {
                    const r = await marcarDisponivel(s.id, cultoId, marcado);
                    if (!r.ok) {
                      desfazer();
                      setAviso({ texto: r.erro, erro: true });
                    }
                  })
                }
              />
            ))}
          </div>
        </Secao>
      )}

      {/* ───── Datas em que não pode ───── */}
      {podeDisponibilidade && (
        <DatasIndisponiveis
          lista={indisponivel}
          pendente={pendente}
          salvar={(nova, msg, depois) => rodar(() => salvarIndisponibilidade(nova), msg, depois)}
        />
      )}
    </div>
  );
}

function DatasIndisponiveis({
  lista,
  pendente,
  salvar,
}: {
  lista: DataIndisponivel[];
  pendente: boolean;
  salvar: (nova: DataIndisponivel[], msg: string, depois?: () => void) => void;
}) {
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  const [motivo, setMotivo] = useState("");
  // Agrupa dias seguidos com o mesmo motivo ("28/12 a 30/12 · Férias").
  const grupos: { de: string; ate: string; motivo: string; datas: string[] }[] = [];
  for (const x of lista) {
    const g = grupos.at(-1);
    if (g && g.motivo === x.motivo && diasEntre(g.ate, x.data).length === 2) {
      g.ate = x.data;
      g.datas.push(x.data);
    } else grupos.push({ de: x.data, ate: x.data, motivo: x.motivo, datas: [x.data] });
  }
  return (
    <Secao
      titulo="Datas em que não posso servir"
      apoio="Viagem, férias, plantão no trabalho… Avise com antecedência: o sorteio não escolhe você nessas datas."
    >
      <div className="grid grid-cols-1 items-start gap-x-12 gap-y-10 md:grid-cols-2">
        <form
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!de) return;
            const fim = ate && ate >= de ? ate : de;
            const novas = diasEntre(de, fim).map((data) => ({ data, motivo: motivo.trim() }));
            const juntas = [...lista.filter((x) => !novas.some((n) => n.data === x.data)), ...novas];
            salvar(juntas, novas.length === 1 ? "Data salva." : `${novas.length} datas salvas.`, () => {
              setDe("");
              setAte("");
              setMotivo("");
            });
          }}
        >
          <div className="grid grid-cols-1 gap-5 min-[420px]:grid-cols-2 min-[420px]:gap-4">
            <label className="rotulo">
              De
              <input type="date" required value={de} onChange={(e) => setDe(e.target.value)} className="campo" />
            </label>
            <label className="rotulo">
              <span>
                Até <span className="font-normal text-suave">(opcional)</span>
              </span>
              <input type="date" value={ate} min={de || undefined} onChange={(e) => setAte(e.target.value)} className="campo" />
            </label>
          </div>
          <label className="rotulo">
            <span>
              Motivo <span className="font-normal text-suave">(opcional, só os líderes veem)</span>
            </span>
            <input value={motivo} maxLength={120} onChange={(e) => setMotivo(e.target.value)} className="campo" placeholder="Ex.: viagem em família" />
          </label>
          <button type="submit" className="botao self-start" disabled={pendente || !de}>
            Salvar datas
          </button>
        </form>
        <div>
          {grupos.length === 0 && <p className="apoio">Nenhuma data marcada. Você aparece como disponível para os líderes.</p>}
          <ul className="lista">
            {grupos.map((g) => (
              <li key={g.de} className="flex items-center justify-between gap-4 py-4 first:pt-0">
                <span className="min-w-0">
                  <span className="block font-semibold">{g.de === g.ate ? rotuloLongo(g.de) : `${rotuloLongo(g.de)} a ${rotuloLongo(g.ate)}`}</span>
                  {g.motivo && <span className="apoio block truncate">{g.motivo}</span>}
                </span>
                <button
                  type="button"
                  className="botao-texto shrink-0"
                  disabled={pendente}
                  onClick={() => salvar(lista.filter((x) => !g.datas.includes(x.data)), "Data removida.")}
                >
                  Remover
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Secao>
  );
}

function CartaoVaga({
  v,
  pedido,
  podeTroca,
  pendente,
  pedir,
  cancelar,
  confirmar,
}: {
  v: ItemVaga;
  pedido?: ItemPedido;
  podeTroca: boolean;
  pendente: boolean;
  pedir: (motivo: string, fechar: () => void) => void;
  cancelar: (p: ItemPedido) => void;
  confirmar: (sim: boolean) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [motivo, setMotivo] = useState("");
  return (
    <article className="flex flex-col gap-5 py-8 first:pt-0 last:pb-0">
      <div className="grid grid-cols-1 gap-x-10 gap-y-4 sm:grid-cols-[1fr_14rem]">
        <div>
          <p className={`text-sm font-semibold ${v.hoje ? "text-marca" : "text-suave"}`}>
            {v.hoje ? "Hoje · " : ""}
            {v.quando}
            {v.turno && ` · ${v.turno}`}
          </p>
          <h3 className="mt-1 text-2xl leading-tight font-bold tracking-tight">{v.culto}</h3>
          <p className="mt-2 text-lg font-semibold">
            <span className="mr-2" aria-hidden="true">
              {v.rotulo}
            </span>
            Você{v.nomeFuncao ? ` · ${v.nomeFuncao}` : ""}
            {v.aprendiz && " · em treinamento"}
          </p>
          {v.acompanhante && <p className="mt-1">{v.acompanhante} acompanha você, em treinamento.</p>}
          <p className="apoio mt-1">
            {v.evento && <SeloEvento />}
            {v.escala}
          </p>
        </div>
        {v.colegas.length > 0 && (
          <div>
            <p className="text-sm font-semibold text-suave">Com você</p>
            <ul className="mt-1.5 flex flex-col gap-1">
              {v.colegas.map((c, i) => (
                <li key={i} className="flex items-center gap-2">
                  <span className="w-6 text-center" aria-hidden="true">
                    {c.rotulo}
                  </span>
                  <span className={c.nome === "a definir" ? "text-suave" : "font-medium"}>{c.nome}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {v.checklist && <ChecklistFuncao chave={v.chave} funcao={v.nomeFuncao} checklist={v.checklist} />}

      {v.aprendiz ? (
        <p className="apoio">Você vai junto para aprender. Se não puder, avise um líder.</p>
      ) : pedido ? (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <span className="font-semibold">Pedido de troca enviado. Aguardando um líder.</span>
          <button className="botao-secundario" disabled={pendente} onClick={() => cancelar(pedido)}>
            Cancelar pedido
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          {v.confirmada ? (
            <p className="flex items-center gap-4 text-[0.9375rem] font-semibold">
              <span>✓ Você confirmou que viu</span>
              <button type="button" className="botao-texto" disabled={pendente} onClick={() => confirmar(false)}>
                Desfazer
              </button>
            </p>
          ) : (
            <button type="button" className="botao" disabled={pendente} onClick={() => confirmar(true)}>
              <Icone nome="joinha" />
              Confirmo que vi
            </button>
          )}
          {podeTroca && !aberto && (
            <button className="botao-secundario" onClick={() => setAberto(true)}>
              Não vou poder
            </button>
          )}
        </div>
      )}

      {!v.aprendiz && !pedido && podeTroca && aberto && (
        <form
          className="flex max-w-xl flex-col gap-4 border-t border-borda pt-5"
          onSubmit={(e) => {
            e.preventDefault();
            pedir(motivo, () => {
              setAberto(false);
              setMotivo("");
            });
          }}
        >
          <label className="rotulo">
            <span>
              Por que não vai poder? <span className="font-normal text-suave">(opcional)</span>
            </span>
            <textarea
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              maxLength={300}
              rows={2}
              className="campo campo-cresce [field-sizing:content]"
              placeholder="Ex.: vou viajar no fim de semana"
            />
          </label>
          <p className="text-sm text-suave">
            Se alguém que marcou &quot;Posso&quot; neste culto fizer a sua função, a troca acontece na hora. Se não, vai para os líderes.
          </p>
          <div className="flex flex-wrap gap-3">
            <button type="submit" className="botao" disabled={pendente}>
              Confirmar troca
            </button>
            <button type="button" className="botao-secundario" onClick={() => setAberto(false)}>
              Voltar
            </button>
          </div>
        </form>
      )}
    </article>
  );
}

function Disponibilidade({
  s,
  aoMudar,
}: {
  s: EmMontagem;
  aoMudar: (cultoId: string, marcado: boolean, desfazer: () => void) => void;
}) {
  // Marca na hora (otimista); se o servidor recusar, desfaz.
  const [marcados, setMarcados] = useState(() => new Set(s.cultos.filter((c) => c.marcado).map((c) => c.id)));
  const alternar = (id: string) => {
    const marcado = !marcados.has(id);
    const aplicar = (sim: boolean) =>
      setMarcados((m) => {
        const n = new Set(m);
        if (sim) n.add(id);
        else n.delete(id);
        return n;
      });
    aplicar(marcado);
    aoMudar(id, marcado, () => aplicar(!marcado));
  };
  return (
    <article>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6">
        <h3 className="titulo-item">
          {s.evento && <SeloEvento />}
          {s.titulo}
          {s.quando && <span className="ml-2 font-medium text-suave">{s.quando}</span>}
        </h3>
        <p className="text-sm text-suave">
          {marcados.size} de {s.cultos.length} marcado{s.cultos.length === 1 ? "" : "s"}
        </p>
      </div>
      <ul className="lista mt-3 border-y border-borda">
        {s.cultos.map((c) => {
          const sim = marcados.has(c.id);
          const culto = (
            <span className="min-w-0">
              <span className="block text-sm text-suave">
                {c.quando}
                {c.turno && ` · ${c.turno}`}
              </span>
              <span className={`block leading-snug font-semibold ${c.bloqueado ? "text-suave" : ""}`}>{c.titulo}</span>
            </span>
          );
          if (c.bloqueado)
            return (
              <li key={c.id} className="flex min-h-16 items-center justify-between gap-4 py-3">
                {culto}
                <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-suave" title={c.bloqueado}>
                  <Icone nome="proibido" className="size-4" />
                  Não posso
                </span>
              </li>
            );
          return (
            <li key={c.id}>
              <button
                type="button"
                role="switch"
                aria-checked={sim}
                onClick={() => alternar(c.id)}
                className="flex min-h-16 w-full cursor-pointer items-center justify-between gap-4 py-3 text-left"
              >
                {culto}
                <span className="opcao shrink-0" data-marcado={sim}>
                  {sim ? "✓ Posso" : "Posso?"}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </article>
  );
}
