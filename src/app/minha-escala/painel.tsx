"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { diasEntre, rotuloLongo } from "@/lib/escala/datas.ts";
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
    <div className={`flex flex-col gap-8 ${pendente ? "cursor-progress" : ""}`}>
      {aviso && (
        <div
          role="alert"
          className={`sticky top-2 z-10 flex items-start justify-between gap-3 rounded-xl border p-3 text-sm font-semibold shadow-sm ${
            aviso.erro ? "border-marca bg-fundo text-marca" : "border-borda bg-superficie"
          }`}
        >
          <span>{aviso.texto}</span>
          <button className="shrink-0 opacity-60 hover:opacity-100" onClick={() => setAviso(null)} aria-label="Fechar aviso">
            ✕
          </button>
        </div>
      )}

      {/* ───── Próximas escalas ───── */}
      <section className="grid grid-cols-1 items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
        <div className="col-span-full">
          <h2 className="text-lg font-black">Quando você serve</h2>
          <p className="text-sm text-suave">Escalas publicadas pelos líderes.</p>
          {vagas.length > 0 && (
            <a href="/minha-escala/agenda" download className="botao-secundario mt-2 inline-flex">
              📆 Adicionar à minha agenda
            </a>
          )}
        </div>
        {vagas.length === 0 && (
          <p className="col-span-full cartao text-sm text-suave">Você não está em nenhuma escala publicada agora. Quando os líderes publicarem, aparece aqui.</p>
        )}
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
      </section>

      {resolvidos.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-black">Seus pedidos de troca</h2>
          <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {resolvidos.map((p) => (
              <li key={p.id} className="cartao !py-3 text-sm">
                <p className="font-bold">{p.onde}</p>
                {p.status === "aceito" ? (
                  <p>✅ Troca feita{p.substituto ? `: ${p.substituto} entrou no seu lugar.` : ". A vaga ficou com os líderes."}</p>
                ) : (
                  <p className="text-marca">✋ Pedido recusado: você continua na escala. Fale com um líder.</p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ───── Disponibilidade ───── */}
      {podeDisponibilidade && (
        <section className="flex flex-col gap-3">
          <div>
            <h2 className="text-lg font-black">Quando você pode servir?</h2>
            <p className="text-sm text-suave">Escalas que os líderes ainda estão montando. Toque nos cultos em que você pode: o sorteio só escolhe entre quem marcou.</p>
          </div>
          {emMontagem.length === 0 && <p className="cartao text-sm text-suave">Nenhuma escala em montagem agora.</p>}
          <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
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
        </section>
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
    <section className="flex flex-col gap-3" aria-labelledby="titulo-datas">
      <div>
        <h2 id="titulo-datas" className="text-lg font-black">
          📅 Datas em que não posso servir
        </h2>
        <p className="text-sm text-suave">Viagem, férias, plantão no trabalho… Avise com antecedência: o sorteio não escolhe você nessas datas.</p>
      </div>
      <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-2">
        <form
          className="cartao flex flex-col gap-3"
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
          <div className="grid grid-cols-2 gap-2">
            <label className="rotulo">
              De
              <input type="date" required value={de} onChange={(e) => setDe(e.target.value)} className="campo" />
            </label>
            <label className="rotulo">
              Até <span className="font-normal text-suave">(opcional)</span>
              <input type="date" value={ate} min={de || undefined} onChange={(e) => setAte(e.target.value)} className="campo" />
            </label>
          </div>
          <label className="rotulo">
            Motivo <span className="font-normal text-suave">(opcional, só os líderes veem)</span>
            <input value={motivo} maxLength={120} onChange={(e) => setMotivo(e.target.value)} className="campo" placeholder="Ex.: viagem em família" />
          </label>
          <button type="submit" className="botao self-start" disabled={pendente || !de}>
            Salvar datas
          </button>
        </form>
        <div className="cartao flex flex-col gap-2">
          {grupos.length === 0 && <p className="text-sm text-suave">Nenhuma data marcada. Você aparece como disponível para os líderes.</p>}
          <ul className="flex flex-col gap-2">
            {grupos.map((g) => (
              <li key={g.de} className="flex items-center justify-between gap-3 rounded-xl bg-superficie px-3 py-2 text-sm">
                <span className="min-w-0">
                  <span className="block font-bold">⛔ {g.de === g.ate ? rotuloLongo(g.de) : `${rotuloLongo(g.de)} a ${rotuloLongo(g.ate)}`}</span>
                  {g.motivo && <span className="block truncate text-suave">{g.motivo}</span>}
                </span>
                <button
                  type="button"
                  className="botao-secundario shrink-0"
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
    </section>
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
    <article className={`cartao flex flex-col gap-3 ${v.hoje ? "border-marca" : ""}`}>
      <div>
        <p className={`text-xs font-black tracking-wide uppercase ${v.hoje ? "text-marca" : "text-suave"}`}>
          {v.hoje ? "Hoje · " : ""}
          {v.quando}
          {v.turno && ` · ${v.turno}`}
        </p>
        <h3 className="text-lg leading-tight font-black">{v.culto}</h3>
        <p className="text-sm text-suave">
          {v.evento && <span className="mr-1.5 rounded-full bg-marca-solida px-2 py-0.5 text-[0.65rem] font-black tracking-wide text-white uppercase">Evento</span>}
          {v.escala}
        </p>
      </div>
      <p className="flex items-center gap-2 rounded-xl bg-superficie px-3 py-2 font-bold">
        <span className="text-xl" aria-hidden="true">
          {v.rotulo}
        </span>
        <span>Você{v.nomeFuncao ? ` · ${v.nomeFuncao}` : ""}</span>
      </p>
      {v.colegas.length > 0 && (
        <ul className="flex flex-col gap-1 text-sm">
          {v.colegas.map((c, i) => (
            <li key={i} className="flex items-center gap-2">
              <span className="w-7 text-center" aria-hidden="true">
                {c.rotulo}
              </span>
              <span className={c.nome === "a definir" ? "text-suave" : "font-semibold"}>{c.nome}</span>
            </li>
          ))}
        </ul>
      )}

      {!pedido &&
        (v.confirmada ? (
          <p className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
            <span>✅ Você confirmou que viu</span>
            <button type="button" className="text-xs font-semibold text-suave underline-offset-2 hover:underline" disabled={pendente} onClick={() => confirmar(false)}>
              Desfazer
            </button>
          </p>
        ) : (
          <button type="button" className="botao self-start" disabled={pendente} onClick={() => confirmar(true)}>
            👍 Confirmo que vi
          </button>
        ))}

      {pedido ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-borda p-2.5 text-sm">
          <span className="font-semibold">🔁 Pedido de troca enviado. Aguardando um líder.</span>
          <button className="botao-secundario" disabled={pendente} onClick={() => cancelar(pedido)}>
            Cancelar pedido
          </button>
        </div>
      ) : (
        podeTroca &&
        (aberto ? (
          <form
            className="flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              pedir(motivo, () => {
                setAberto(false);
                setMotivo("");
              });
            }}
          >
            <label className="rotulo">
              Por que não vai poder? <span className="font-normal text-suave">(opcional)</span>
              <span className="text-xs font-normal text-suave">
                Se alguém que marcou &quot;Posso&quot; neste culto fizer a sua função, a troca acontece na hora. Se não, vai para os líderes.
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
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="botao" disabled={pendente}>
                Confirmar troca
              </button>
              <button type="button" className="botao-secundario" onClick={() => setAberto(false)}>
                Voltar
              </button>
            </div>
          </form>
        ) : (
          <button className="botao-secundario self-start" onClick={() => setAberto(true)}>
            Não vou poder
          </button>
        ))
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
    <article className="cartao flex flex-col gap-3">
      <div>
        <h3 className="leading-tight font-black">
          {s.evento && <span className="mr-1.5 rounded-full bg-marca-solida px-2 py-0.5 align-middle text-[0.65rem] font-black tracking-wide text-white uppercase">Evento</span>}
          {s.titulo}
        </h3>
        {s.quando && <p className="text-sm text-suave">{s.quando}</p>}
        <p className="text-xs font-semibold text-suave">
          {marcados.size} de {s.cultos.length} marcado{s.cultos.length === 1 ? "" : "s"}
        </p>
      </div>
      <ul className="flex flex-col gap-2">
        {s.cultos.map((c) => {
          const sim = marcados.has(c.id);
          if (c.bloqueado)
            return (
              <li key={c.id} className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-dashed border-borda px-3 py-2 opacity-70">
                <span className="min-w-0">
                  <span className="block text-xs font-bold tracking-wide text-suave uppercase">
                    {c.quando}
                    {c.turno && ` · ${c.turno}`}
                  </span>
                  <span className="block font-bold leading-tight">{c.titulo}</span>
                </span>
                <span className="shrink-0 text-right text-xs font-bold" title={c.bloqueado}>
                  ⛔ Não posso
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
                className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left transition ${
                  sim ? "border-marca bg-marca-solida text-white" : "border-borda bg-superficie hover:border-marca"
                }`}
              >
                <span className="min-w-0">
                  <span className={`block text-xs font-bold tracking-wide uppercase ${sim ? "text-white/85" : "text-suave"}`}>
                    {c.quando}
                    {c.turno && ` · ${c.turno}`}
                  </span>
                  <span className="block font-bold leading-tight">{c.titulo}</span>
                </span>
                <span className="shrink-0 text-sm font-black">{sim ? "✓ Posso" : "Posso?"}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </article>
  );
}
