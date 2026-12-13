"use client";
// Editor da semana. Cada clique vira uma Operacao enviada ao servidor, que aplica, salva com
// o ETag e devolve a semana atualizada. Se outra pessoa salvou antes, aparece o aviso de conflito.
import Link from "next/link";
import { Fragment, useMemo, useState, useTransition } from "react";
import type { Funcao, PedidoTroca, RegistroTroca, Voluntario } from "@/lib/dados/escala.ts";
import type { Historico } from "@/lib/escala/sorteio.ts";
import { dataDoCulto, DIAS, type Operacao, type SemanaDoc } from "@/lib/escala/operacoes.ts";
import { dataNaSemana, ddmm, diasEntre, rotuloCurto, rotuloLongo, somarDias } from "@/lib/escala/datas.ts";
import { sugestoesParaSemana, type Programacao, type Sugestao } from "@/lib/escala/avisos-semana.ts";
import { faz, textoWhatsApp, type Culto } from "@/lib/escala/sorteio.ts";
import { SeloStatus } from "../../selo-status";
import { adicionarDosAvisos, adicionarVoluntario, apagar, atenderPedido, duplicar, fechar, operar, publicar, salvarModelo, type Resultado } from "../actions";
import { desenharEscala } from "./imagem";

export type Permissoes = {
  editar: boolean;
  sortear: boolean;
  trocar: boolean;
  publicar: boolean;
  fechar: boolean;
  apagar: boolean;
  criarVoluntario: boolean;
  criarModelo: boolean;
};

type Props = {
  inicial: SemanaDoc;
  etagInicial: string;
  voluntariosIniciais: Voluntario[];
  funcoes: Funcao[];
  historico: Historico;
  trocasIniciais: RegistroTroca[];
  pedidosIniciais: PedidoTroca[];
  confirmacoes: Record<string, string>; // vagaId → quem confirmou que viu (só vale se ainda for a pessoa da vaga)
  programacoes: Programacao[]; // dos avisos, nas datas desta semana (sugestão de cultos)
  perm: Permissoes;
};

export function Editor({ inicial, etagInicial, voluntariosIniciais, funcoes, historico, trocasIniciais, pedidosIniciais, confirmacoes, programacoes, perm }: Props) {
  const [semana, setSemana] = useState(inicial);
  const [trocas, setTrocas] = useState(trocasIniciais);
  const [pedidos, setPedidos] = useState(pedidosIniciais);
  const [etag, setEtag] = useState(etagInicial);
  const [voluntarios, setVoluntarios] = useState(voluntariosIniciais);
  const [aviso, setAviso] = useState<{ texto: string; conflito?: boolean; ok?: boolean } | null>(null);
  const [pendente, iniciar] = useTransition();

  const fechada = semana.status === "fechada";
  const evento = semana.tipo === "evento";
  const diasEvento = useMemo(
    () => (evento && semana.inicio && semana.fim ? diasEntre(semana.inicio, semana.fim) : undefined),
    [evento, semana.inicio, semana.fim],
  );
  const podeEditar = perm.editar && !fechada;
  const ativos = useMemo(() => voluntarios.filter((v) => v.ativo), [voluntarios]);
  const nome = useMemo(() => new Map(voluntarios.map((v) => [v.id, v.nome])), [voluntarios]);
  const escalados = useMemo(() => {
    const ids = new Set(semana.cultos.flatMap((c) => c.vagas.map((v) => v.pessoaId).filter(Boolean) as string[]));
    return voluntarios.filter((v) => ids.has(v.id));
  }, [semana, voluntarios]);
  const preenchidasPub = semana.status === "publicada" ? semana.cultos.flatMap((c) => c.vagas.filter((v) => v.pessoaId)) : [];
  const confirmadasPub = preenchidasPub.filter((v) => confirmacoes[v.id] === v.pessoaId).length;
  const sugestoes = useMemo(
    () => (evento ? [] : sugestoesParaSemana(programacoes, semana.inicio, semana.cultos).filter((s) => !s.jaExiste)),
    [evento, programacoes, semana.inicio, semana.cultos],
  );
  // Avisos da semana seguinte: normalmente dados no dia da última programação desta semana.
  const ultimaData = semana.cultos.map((c) => dataDoCulto(semana, c)).filter(Boolean).sort().at(-1) ?? (semana.inicio ? somarDias(semana.inicio, 6) : undefined);

  function aplicar(r: Resultado & { pedidos?: PedidoTroca[] }) {
    if (r.ok) {
      setSemana(r.semana);
      setEtag(r.etag);
      if (r.trocas) setTrocas(r.trocas);
      if (r.pedidos) setPedidos(r.pedidos);
      setAviso(
        r.semSubstituto
          ? {
              texto: `${r.semSubstituto} vaga${r.semSubstituto === 1 ? " ficou" : "s ficaram"} sem substituto: não havia mais ninguém disponível. Marque mais pessoas em "Quem pode servir" e use 🎲 na vaga, ou escolha alguém na lista.`,
            }
          : null,
      );
    } else setAviso({ texto: r.erro, conflito: r.conflito });
  }
  const exec = (op: Operacao) => iniciar(async () => aplicar(await operar(semana.id, etag, op)));

  return (
    <div className={`flex flex-col gap-5 ${pendente ? "cursor-progress" : ""}`}>
      {aviso && (
        <div
          role="alert"
          className={`sticky top-2 z-10 flex items-start justify-between gap-3 rounded-xl border p-3 text-sm font-semibold shadow-sm ${
            aviso.ok ? "border-borda bg-superficie" : "border-marca bg-fundo text-marca"
          }`}
        >
          <span>{aviso.texto}</span>
          {aviso.conflito ? (
            <button className="botao-secundario shrink-0" onClick={() => location.reload()}>
              Recarregar
            </button>
          ) : (
            <button className="shrink-0 opacity-60 hover:opacity-100" onClick={() => setAviso(null)} aria-label="Fechar aviso">
              ✕
            </button>
          )}
        </div>
      )}

      {/* ───── Cabeçalho ───── */}
      <section className="cartao flex flex-col gap-3">
        <div className="flex flex-wrap-reverse items-start justify-end gap-2 sm:flex-nowrap">
          <CampoTexto
            multilinha
            valor={semana.titulo}
            desativado={!podeEditar}
            className="campo w-full min-w-0 text-xl font-black"
            aoSalvar={(titulo) => exec({ tipo: "editarSemana", campos: { titulo } })}
            rotuloAcessivel="Título da semana"
          />
          <SeloStatus status={semana.status} />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_2fr]">
          <CampoTexto
            valor={semana.referencia}
            desativado={!podeEditar}
            placeholder="Referência (ex.: Salmos 37:5)"
            aoSalvar={(referencia) => exec({ tipo: "editarSemana", campos: { referencia } })}
            rotuloAcessivel="Referência"
          />
          <CampoTexto
            multilinha
            valor={semana.versiculo}
            desativado={!podeEditar}
            placeholder="Versículo"
            aoSalvar={(versiculo) => exec({ tipo: "editarSemana", campos: { versiculo } })}
            rotuloAcessivel="Versículo"
          />
        </div>
        <Datas semana={semana} desativado={!podeEditar} exec={exec} />
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={semana.evitarMesmoDia}
            disabled={!podeEditar}
            onChange={(e) => exec({ tipo: "editarSemana", campos: { evitarMesmoDia: e.target.checked } })}
            className="size-4 accent-marca"
          />
          Evitar a mesma pessoa em dois cultos do mesmo dia
        </label>
      </section>

      {/* ───── Voluntários (cadastro rápido) ───── */}
      <Voluntarios
        ativos={ativos}
        podeCriar={perm.criarVoluntario && !fechada}
        aoCriar={(v) => setVoluntarios((vs) => [...vs, v].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")))}
        aoErro={(texto) => setAviso({ texto })}
      />

      {/* ───── Sugestões dos avisos ───── */}
      {podeEditar && sugestoes.length > 0 && (
        <SugestoesAvisos
          sugestoes={sugestoes}
          pendente={pendente}
          adicionar={(ids) =>
            iniciar(async () => {
              const r = await adicionarDosAvisos(semana.id, etag, ids);
              aplicar(r);
              if (r.ok) setAviso({ ok: true, texto: `${ids.length === 1 ? "Culto adicionado" : "Cultos adicionados"} a partir dos avisos. Confira as vagas e marque quem pode servir.` });
            })
          }
        />
      )}

      {/* ───── Cultos ───── */}
      <section className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
        <div className="col-span-full flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-black">{evento ? "Programação" : "Cultos"}</h2>
            {preenchidasPub.length > 0 && (
              <p className="text-sm text-suave">
                👍 <strong className="text-texto">{confirmadasPub} de {preenchidasPub.length}</strong> confirmaram que viram a escala
              </p>
            )}
          </div>
          <div className="flex flex-wrap justify-end gap-2">
          {podeEditar && semana.cultos.length > 0 && ativos.some((v) => v.diasHabituais?.length) && (
            <button
              className="botao-secundario"
              disabled={pendente}
              title="Marca como disponível, em cada culto, quem costuma servir naquele dia da semana (configurado na tela Voluntários). Não desmarca ninguém."
              onClick={() => exec({ tipo: "marcarHabituais" })}
            >
              📅 Marcar pelos dias habituais
            </button>
          )}
          {perm.sortear && semana.status === "rascunho" && (
            <button
              className="botao"
              disabled={pendente || !semana.cultos.some((c) => c.vagas.length)}
              onClick={() => {
                const preenchidas = semana.cultos.some((c) => c.vagas.some((v) => v.pessoaId && !v.travada));
                if (!preenchidas || confirm("Sortear de novo todas as vagas que não estão travadas (🔒)?")) exec({ tipo: "sortear" });
              }}
            >
              🎲 Sortear {evento ? "evento" : "semana"}
            </button>
          )}
          </div>
        </div>
        {semana.cultos.length === 0 && (
          <p className="col-span-full text-sm text-suave">{evento ? "Nenhuma programação ainda. Adicione a primeira abaixo, escolhendo o dia." : "Nenhum culto ainda. Adicione o primeiro abaixo."}</p>
        )}
        {semana.cultos.map((c, i) => {
          const anterior = semana.cultos[i - 1];
          const proximo = semana.cultos[i + 1];
          const abreDia = evento && !!c.data && c.data !== anterior?.data;
          return (
            <Fragment key={c.id}>
              {abreDia && (
                <h3 className="col-span-full mt-2 flex items-center gap-2 text-sm font-black tracking-wide text-marca uppercase">
                  <span className="h-0.5 w-6 rounded bg-marca" aria-hidden="true" />
                  {rotuloLongo(c.data!)}
                </h3>
              )}
              <CartaoCulto
                culto={c}
                primeiro={!anterior || (evento && anterior.data !== c.data)}
                ultimo={!proximo || (evento && proximo.data !== c.data)}
                ativos={ativos}
                nome={nome}
                funcoes={funcoes}
                diasEvento={diasEvento}
                inicioSemana={evento ? undefined : semana.inicio}
                podeEditar={podeEditar}
                podeSortear={perm.sortear && !fechada}
                exec={exec}
                dataCulto={c.data ?? dataNaSemana(semana.inicio, c.dia)}
                publicada={semana.status === "publicada"}
                confirmacoes={confirmacoes}
                voluntarios={voluntarios}
              />
            </Fragment>
          );
        })}
        {podeEditar && (
          <div className="col-span-full">
            <NovoCulto
              diasEvento={diasEvento}
              inicioSemana={evento ? undefined : semana.inicio}
              aoAdicionar={(titulo, turno, dia, data) => exec({ tipo: "addCulto", titulo, turno, dia, ...(data ? { data } : {}) })}
            />
          </div>
        )}
      </section>

      {/* ───── Pedidos de troca dos voluntários ───── */}
      {perm.trocar && !fechada && pedidos.some((p) => p.status === "pendente") && (
        <PedidosTroca
          pedidos={pedidos.filter((p) => p.status === "pendente")}
          semana={semana}
          nome={nome}
          pendente={pendente}
          atender={(pedidoId, aceitar) => iniciar(async () => aplicar(await atenderPedido(semana.id, etag, pedidoId, aceitar)))}
        />
      )}

      {/* ───── Troca ───── */}
      {perm.trocar && !fechada && escalados.length > 0 && (
        <AlguemNaoPode escalados={escalados} aoConfirmar={(pessoaId) => exec({ tipo: "naoPode", pessoaId })} />
      )}

      {/* ───── Equilíbrio e trocas ───── */}
      {ativos.length > 0 && semana.cultos.some((c) => c.vagas.length) && <Equilibrio semana={semana} ativos={ativos} historico={historico} />}
      {trocas.length > 0 && <HistoricoTrocas trocas={trocas} semana={semana} nome={nome} />}

      {/* ───── WhatsApp ───── */}
      <ImagemEscala semana={semana} nome={(id) => nome.get(id)} />
      <TextoWhatsApp texto={textoWhatsApp(semana, voluntarios.map((v) => ({ id: v.id, nome: v.nome, habilidades: v.habilidades })))} />

      {/* ───── Ações da semana ───── */}
      <section className="cartao flex flex-wrap gap-2">
        {perm.publicar && !fechada && (
          <button
            className={semana.status === "rascunho" ? "botao" : "botao-secundario"}
            disabled={pendente}
            onClick={() => iniciar(async () => aplicar(await publicar(semana.id, etag, semana.status === "rascunho")))}
          >
            {semana.status === "rascunho" ? "Publicar" : "Voltar para rascunho"}
          </button>
        )}
        {perm.fechar && !fechada && (
          <button
            className="botao-secundario"
            disabled={pendente}
            onClick={() => {
              if (confirm("Fechar a semana? Ela fica só para consulta e as escalas entram no histórico do sorteio."))
                iniciar(async () => aplicar(await fechar(semana.id, etag)));
            }}
          >
            Fechar semana
          </button>
        )}
        {perm.editar && semana.cultos.length > 0 && (
          <button
            className="botao-secundario"
            disabled={pendente}
            title={evento ? "Cria um novo evento com a mesma programação e vagas, sem pessoas" : "Cria a semana seguinte com os mesmos cultos e vagas, sem pessoas"}
            onClick={() =>
              iniciar(async () => {
                const r = await duplicar(semana.id);
                if (r) setAviso({ texto: r.erro });
              })
            }
          >
            {evento ? "Duplicar evento" : "Criar próxima semana igual"}
          </button>
        )}
        {perm.editar && !evento && ultimaData && (
          <Link
            href={`/gerenciador-avisos?base=${ultimaData}`}
            className="botao-secundario"
            title="Programações da semana seguinte, como são anunciadas no último culto"
          >
            📣 Avisos da próxima semana
          </Link>
        )}
        {perm.criarModelo && semana.cultos.length > 0 && (
          <button
            className="botao-secundario"
            disabled={pendente}
            onClick={() => {
              const n = prompt("Nome do modelo (ex.: Semana normal):");
              if (n)
                iniciar(async () => {
                  const r = await salvarModelo(semana.id, n);
                  setAviso(r.ok ? { texto: `Modelo "${n}" salvo. Ele aparece ao criar uma nova semana.`, ok: true } : { texto: r.erro! });
                });
            }}
          >
            Salvar como modelo
          </button>
        )}
        {perm.apagar && (
          <button
            className="botao-secundario ml-auto hover:!border-marca"
            disabled={pendente}
            onClick={() => {
              if (confirm("Apagar esta semana de vez? Não dá para desfazer."))
                iniciar(async () => {
                  const r = await apagar(semana.id);
                  if (r) setAviso({ texto: r.erro });
                });
            }}
          >
            Apagar semana
          </button>
        )}
      </section>
    </div>
  );
}

// ─────────────────────────── Peças ───────────────────────────

/**
 * Campo que salva ao sair dele (ou Enter), só se o valor mudou.
 * multilinha: textarea que cresce com o texto (CSS field-sizing) — no celular, títulos e
 * versículos longos quebram linha em vez de ficarem cortados. Enter continua salvando.
 */
function CampoTexto(props: {
  valor: string;
  aoSalvar: (v: string) => void;
  desativado?: boolean;
  placeholder?: string;
  className?: string;
  rotuloAcessivel: string;
  multilinha?: boolean;
}) {
  if (props.multilinha)
    return (
      <textarea
        key={props.valor}
        rows={1}
        defaultValue={props.valor}
        disabled={props.desativado}
        placeholder={props.placeholder}
        aria-label={props.rotuloAcessivel}
        className={`${props.className ?? "campo w-full"} campo-cresce [field-sizing:content]`}
        onBlur={(e) => e.target.value.trim() !== props.valor && props.aoSalvar(e.target.value.replace(/\s*\n\s*/g, " "))}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            e.currentTarget.blur();
          }
        }}
      />
    );
  return (
    <input
      key={props.valor}
      defaultValue={props.valor}
      disabled={props.desativado}
      placeholder={props.placeholder}
      aria-label={props.rotuloAcessivel}
      className={props.className ?? "campo w-full"}
      onBlur={(e) => e.target.value.trim() !== props.valor && props.aoSalvar(e.target.value)}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
    />
  );
}

function Voluntarios(props: {
  ativos: Voluntario[];
  podeCriar: boolean;
  aoCriar: (v: Voluntario) => void;
  aoErro: (t: string) => void;
}) {
  const [nome, setNome] = useState("");
  const [pendente, iniciar] = useTransition();
  const enviar = () =>
    nome.trim() &&
    iniciar(async () => {
      const r = await adicionarVoluntario(nome);
      if (r.ok) {
        props.aoCriar(r.voluntario);
        setNome("");
      } else props.aoErro(r.erro);
    });

  return (
    <section className="cartao flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-black">Voluntários</h2>
        <span className="text-sm text-suave">
          {props.ativos.length} ativos ·{" "}
          <Link href="/voluntarios" className="font-semibold hover:text-marca">
            funções e cadastro completo →
          </Link>
        </span>
      </div>
      {props.ativos.length === 0 && <p className="text-sm opacity-70">Cadastre os voluntários para poder marcá-los nos cultos.</p>}
      <div className="flex flex-wrap gap-1.5">
        {props.ativos.map((v) => (
          <span key={v.id} className="rounded-full border border-borda px-2.5 py-0.5 text-sm font-medium">
            {v.nome}
          </span>
        ))}
      </div>
      {props.podeCriar && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            enviar();
          }}
        >
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Nome do voluntário"
            aria-label="Nome do voluntário"
            className="campo min-w-0 flex-1"
          />
          <button type="submit" className="botao-secundario" disabled={pendente || !nome.trim()}>
            Adicionar
          </button>
        </form>
      )}
    </section>
  );
}

function CartaoCulto(props: {
  culto: Culto;
  primeiro: boolean;
  ultimo: boolean;
  ativos: Voluntario[];
  nome: Map<string, string>;
  funcoes: Funcao[];
  diasEvento?: string[]; // evento: os dias possíveis
  inicioSemana?: string; // semana com data: mostra a data ao lado do dia da semana
  podeEditar: boolean;
  podeSortear: boolean;
  exec: (op: Operacao) => void;
  dataCulto?: string;
  publicada: boolean;
  confirmacoes: Record<string, string>;
  voluntarios: Voluntario[];
}) {
  const { culto: c, exec, podeEditar, funcoes } = props;
  const [novaVaga, setNovaVaga] = useState("");
  const comFuncoes = funcoes.length > 0;
  const disponiveis = new Set(c.disponiveis);
  // Quem avisou (em Minha escala) que não pode na data deste culto → motivo.
  const naoPode = new Map(
    props.dataCulto ? props.ativos.flatMap((v) => (v.indisponivel ?? []).filter((x) => x.data === props.dataCulto).map((x) => [v.id, x.motivo] as const)) : [],
  );
  const cadastro = new Map(props.voluntarios.map((v) => [v.id, v]));
  function lembrar(vagaRotulo: string, funcaoId: string | undefined, pessoaId: string) {
    const p = cadastro.get(pessoaId);
    if (!p?.telefone) return;
    const funcao = funcoes.find((f) => f.id === funcaoId)?.nome;
    const quando = [props.dataCulto ? rotuloLongo(props.dataCulto) : DIAS[c.dia], c.turno].filter(Boolean).join(" · ");
    const texto = `Oi, ${p.nome.split(" ")[0]}! Lembrete da escala de mídia: você está em ${vagaRotulo}${funcao ? ` ${funcao}` : ""} no ${c.titulo} (${quando}). Confirme no portal: ${location.origin}/minha-escala`;
    window.open(`https://wa.me/55${p.telefone}?text=${encodeURIComponent(texto)}`, "_blank", "noopener");
  }

  return (
    <article className="cartao flex flex-col gap-4">
      {/* Cabeçalho do culto */}
      <div className="flex flex-wrap items-center gap-2">
        <CampoTexto
          multilinha
          valor={c.titulo}
          desativado={!podeEditar}
          className="campo min-w-0 flex-1 basis-full font-bold sm:basis-40"
          aoSalvar={(titulo) => exec({ tipo: "editarCulto", cultoId: c.id, campos: { titulo } })}
          rotuloAcessivel="Nome do culto"
        />
        <CampoTexto
          valor={c.turno}
          desativado={!podeEditar}
          placeholder="Turno (opcional)"
          className="campo w-40"
          aoSalvar={(turno) => exec({ tipo: "editarCulto", cultoId: c.id, campos: { turno } })}
          rotuloAcessivel="Turno"
        />
        <SeletorDia
          diasEvento={props.diasEvento}
          inicioSemana={props.inicioSemana}
          dia={c.dia}
          data={c.data}
          desativado={!podeEditar}
          aoMudar={(campos) => exec({ tipo: "editarCulto", cultoId: c.id, campos })}
        />
        {podeEditar && (
          <div className="flex gap-1">
            <BotaoIcone titulo="Subir" desativado={props.primeiro} aoClicar={() => exec({ tipo: "moverCulto", cultoId: c.id, direcao: -1 })}>
              ↑
            </BotaoIcone>
            <BotaoIcone titulo="Descer" desativado={props.ultimo} aoClicar={() => exec({ tipo: "moverCulto", cultoId: c.id, direcao: 1 })}>
              ↓
            </BotaoIcone>
            <BotaoIcone
              titulo="Remover culto"
              aoClicar={() => confirm(`Remover o culto "${c.titulo}"?`) && exec({ tipo: "removerCulto", cultoId: c.id })}
            >
              ✕
            </BotaoIcone>
          </div>
        )}
      </div>

      {/* Disponíveis */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold">
            Quem pode servir <span className="font-medium opacity-60">({disponiveis.size})</span>
          </h3>
          {podeEditar && props.ativos.length > 0 && (
            <div className="flex gap-2 text-xs font-semibold">
              <button className="min-h-9 px-1 hover:text-marca" onClick={() => exec({ tipo: "disponivelTodos", cultoId: c.id, marcado: true })}>
                Marcar todos
              </button>
              <button className="min-h-9 px-1 hover:text-marca" onClick={() => exec({ tipo: "disponivelTodos", cultoId: c.id, marcado: false })}>
                Limpar
              </button>
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {props.ativos.length === 0 && <p className="text-sm opacity-60">Cadastre voluntários acima.</p>}
          {props.ativos.map((v) => {
            const marcado = disponiveis.has(v.id);
            if (naoPode.has(v.id) && !marcado)
              return (
                <span
                  key={v.id}
                  title={`Avisou que não pode nesta data${naoPode.get(v.id) ? `: ${naoPode.get(v.id)}` : ""}`}
                  className="inline-flex min-h-9 items-center rounded-full border border-dashed border-borda px-3 py-1 text-sm font-semibold text-suave line-through decoration-1"
                >
                  ⛔ {v.nome}
                </span>
              );
            return (
              <button
                key={v.id}
                disabled={!podeEditar}
                aria-pressed={marcado}
                onClick={() => exec({ tipo: "disponivel", cultoId: c.id, pessoaId: v.id, marcado: !marcado })}
                className={`min-h-9 rounded-full border px-3 py-1 text-sm font-semibold transition ${
                  marcado ? "border-marca-solida bg-marca-solida text-white" : "border-borda bg-superficie text-suave hover:text-texto"
                }`}
              >
                {v.nome}
              </button>
            );
          })}
        </div>
      </div>

      {/* Vagas */}
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-bold">Vagas</h3>
        {c.vagas.length === 0 && (
          <p className="text-sm opacity-60">Nenhuma vaga. {comFuncoes ? "Escolha a função abaixo." : "Adicione a função abaixo (ex.: 🖥️, 📸, 🎥)."}</p>
        )}
        {c.vagas.map((v) => (
          <div key={v.id} className="flex flex-wrap items-center gap-2">
            {comFuncoes ? (
              <select
                value={v.funcaoId ?? ""}
                disabled={!podeEditar}
                aria-label="Função da vaga"
                className="campo w-44"
                onChange={(e) => e.target.value && exec({ tipo: "editarVaga", cultoId: c.id, vagaId: v.id, funcaoId: e.target.value })}
              >
                {!v.funcaoId && <option value="">{v.rotulo} (texto)</option>}
                {v.funcaoId && !funcoes.some((f) => f.id === v.funcaoId) && <option value={v.funcaoId}>{v.rotulo} (removida)</option>}
                {funcoes.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.emoji} {f.nome}
                  </option>
                ))}
              </select>
            ) : (
              <CampoTexto
                valor={v.rotulo}
                desativado={!podeEditar}
                className="campo w-24 text-center"
                aoSalvar={(rotulo) => exec({ tipo: "editarVaga", cultoId: c.id, vagaId: v.id, rotulo })}
                rotuloAcessivel="Função da vaga"
              />
            )}
            <select
              value={v.pessoaId ?? ""}
              disabled={!podeEditar}
              aria-label={`Pessoa na vaga ${v.rotulo}`}
              className="campo min-w-40 flex-1"
              onChange={(e) => exec({ tipo: "definirVaga", cultoId: c.id, vagaId: v.id, pessoaId: e.target.value || null })}
            >
              <option value="">—</option>
              {v.pessoaId && !props.ativos.some((a) => a.id === v.pessoaId) && (
                <option value={v.pessoaId}>{props.nome.get(v.pessoaId) ?? "?"}</option>
              )}
              {props.ativos.map((a) => {
                const avisos = [
                  naoPode.has(a.id) && "⛔ avisou que não pode",
                  !disponiveis.has(a.id) && "não marcado",
                  !faz({ id: a.id, nome: a.nome, habilidades: a.habilidades }, v) && "não faz esta função",
                ].filter(Boolean);
                return (
                  <option key={a.id} value={a.id}>
                    {a.nome}
                    {avisos.length ? ` (${avisos.join(", ")})` : ""}
                  </option>
                );
              })}
            </select>
            <BotaoIcone
              titulo={v.travada ? "Destravar (o sorteio pode mudar)" : "Travar (o sorteio não mexe)"}
              ativo={v.travada}
              desativado={!podeEditar}
              aoClicar={() => exec({ tipo: "travar", cultoId: c.id, vagaId: v.id, travada: !v.travada })}
            >
              {v.travada ? "🔒" : "🔓"}
            </BotaoIcone>
            {props.publicada && v.pessoaId && (
              <span
                className={`inline-flex size-10 shrink-0 items-center justify-center rounded-full text-base ${props.confirmacoes[v.id] === v.pessoaId ? "" : "opacity-30 grayscale"}`}
                title={props.confirmacoes[v.id] === v.pessoaId ? "Confirmou que viu a escala" : "Ainda não confirmou que viu"}
                aria-label={props.confirmacoes[v.id] === v.pessoaId ? "Confirmou que viu" : "Ainda não confirmou"}
              >
                👍
              </span>
            )}
            {props.publicada && v.pessoaId && cadastro.get(v.pessoaId)?.telefone && (
              <BotaoIcone titulo={`Mandar lembrete para ${props.nome.get(v.pessoaId)} no WhatsApp`} aoClicar={() => lembrar(v.rotulo, v.funcaoId, v.pessoaId!)}>
                📲
              </BotaoIcone>
            )}
            {props.podeSortear && (
              <BotaoIcone titulo="Sortear só esta vaga" aoClicar={() => exec({ tipo: "resortear", cultoId: c.id, vagaId: v.id })}>
                🎲
              </BotaoIcone>
            )}
            {podeEditar && (
              <BotaoIcone titulo="Remover vaga" aoClicar={() => exec({ tipo: "removerVaga", cultoId: c.id, vagaId: v.id })}>
                ✕
              </BotaoIcone>
            )}
          </div>
        ))}
        {podeEditar && (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (novaVaga.trim()) {
                exec(comFuncoes ? { tipo: "addVaga", cultoId: c.id, funcaoId: novaVaga } : { tipo: "addVaga", cultoId: c.id, rotulo: novaVaga });
                setNovaVaga("");
              }
            }}
          >
            {comFuncoes ? (
              <select value={novaVaga} onChange={(e) => setNovaVaga(e.target.value)} aria-label="Função da nova vaga" className="campo w-48">
                <option value="">Nova vaga…</option>
                {funcoes.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.emoji} {f.nome}
                  </option>
                ))}
              </select>
            ) : (
              <input
                value={novaVaga}
                onChange={(e) => setNovaVaga(e.target.value)}
                placeholder="Nova vaga (ex.: 🖥️/🎥)"
                aria-label="Função da nova vaga"
                className="campo w-48"
              />
            )}
            <button type="submit" className="botao-secundario" disabled={!novaVaga.trim()}>
              + Vaga
            </button>
          </form>
        )}
      </div>
    </article>
  );
}

function BotaoIcone(props: { titulo: string; aoClicar: () => void; desativado?: boolean; ativo?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      title={props.titulo}
      aria-label={props.titulo}
      disabled={props.desativado}
      onClick={props.aoClicar}
      className={`grid size-9 place-items-center rounded-lg border text-base transition hover:border-marca disabled:opacity-30 ${
        props.ativo ? "border-marca" : "border-borda"
      }`}
    >
      {props.children}
    </button>
  );
}

/** Datas da escala: período do evento, ou início da semana (opcional, mostra as datas nos cultos). */
function Datas({ semana, desativado, exec }: { semana: SemanaDoc; desativado: boolean; exec: (op: Operacao) => void }) {
  if (semana.tipo === "evento")
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="rotulo">
          Primeiro dia
          <input
            type="date"
            value={semana.inicio ?? ""}
            disabled={desativado}
            className="campo"
            onChange={(e) => e.target.value && exec({ tipo: "editarSemana", campos: { inicio: e.target.value, fim: semana.fim } })}
          />
        </label>
        <label className="rotulo">
          Último dia
          <input
            type="date"
            value={semana.fim ?? ""}
            min={semana.inicio}
            disabled={desativado}
            className="campo"
            onChange={(e) => e.target.value && exec({ tipo: "editarSemana", campos: { inicio: semana.inicio, fim: e.target.value } })}
          />
        </label>
      </div>
    );
  return (
    <label className="rotulo sm:max-w-xs">
      Início da semana <span className="font-normal text-suave">(opcional — mostra a data de cada culto)</span>
      <input
        type="date"
        value={semana.inicio ?? ""}
        disabled={desativado}
        className="campo"
        onChange={(e) => exec({ tipo: "editarSemana", campos: { inicio: e.target.value } })}
      />
    </label>
  );
}

/** Dia do culto: dias do evento (com data) ou dia da semana (com a data, se a semana tiver início). */
function SeletorDia(props: {
  diasEvento?: string[];
  inicioSemana?: string;
  dia: number;
  data?: string;
  desativado?: boolean;
  aoMudar: (campos: { dia?: number; data?: string }) => void;
}) {
  if (props.diasEvento)
    return (
      <select
        value={props.data ?? ""}
        disabled={props.desativado}
        aria-label="Dia do evento"
        className="campo"
        onChange={(e) => e.target.value && props.aoMudar({ data: e.target.value })}
      >
        {!props.data && <option value="">Escolha o dia…</option>}
        {props.diasEvento.map((d) => (
          <option key={d} value={d}>
            {rotuloCurto(d)}
          </option>
        ))}
      </select>
    );
  return (
    <select value={props.dia} disabled={props.desativado} aria-label="Dia da semana" className="campo" onChange={(e) => props.aoMudar({ dia: +e.target.value })}>
      {DIAS.map((d, i) => {
        const data = dataNaSemana(props.inicioSemana, i);
        return (
          <option key={d} value={i}>
            {d}
            {data ? ` ${ddmm(data)}` : ""}
          </option>
        );
      })}
    </select>
  );
}

function NovoCulto({
  diasEvento,
  inicioSemana,
  aoAdicionar,
}: {
  diasEvento?: string[];
  inicioSemana?: string;
  aoAdicionar: (titulo: string, turno: string, dia: number, data?: string) => void;
}) {
  const [titulo, setTitulo] = useState("");
  const [turno, setTurno] = useState("");
  const [dia, setDia] = useState(0);
  const [data, setData] = useState<string | undefined>(diasEvento?.[0]);
  const evento = !!diasEvento;
  return (
    <form
      className="cartao flex flex-wrap items-end gap-2 border-dashed"
      onSubmit={(e) => {
        e.preventDefault();
        if (!titulo.trim()) return;
        aoAdicionar(titulo, turno, dia, evento ? (data ?? diasEvento?.[0]) : undefined);
        setTitulo("");
        setTurno("");
      }}
    >
      <label className="rotulo min-w-40 flex-1">
        {evento ? "Nova programação" : "Novo culto"}
        <input
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          placeholder={evento ? "Ex.: Plenária, Culto de abertura" : "Ex.: Culto da Família"}
          className="campo"
        />
      </label>
      <label className="rotulo w-40">
        {evento ? "Horário" : "Turno"}
        <input value={turno} onChange={(e) => setTurno(e.target.value)} placeholder="Ex.: 9h" className="campo" />
      </label>
      <label className="rotulo">
        Dia
        <SeletorDia
          diasEvento={diasEvento}
          inicioSemana={inicioSemana}
          dia={dia}
          data={data ?? diasEvento?.[0]}
          aoMudar={(c) => {
            if (c.data) setData(c.data);
            if (c.dia !== undefined) setDia(c.dia);
          }}
        />
      </label>
      <button type="submit" className="botao" disabled={!titulo.trim()}>
        + {evento ? "Programação" : "Culto"}
      </button>
    </form>
  );
}

function AlguemNaoPode({ escalados, aoConfirmar }: { escalados: Voluntario[]; aoConfirmar: (id: string) => void }) {
  const [pessoa, setPessoa] = useState("");
  return (
    <section className="cartao flex flex-col gap-3">
      <div>
        <h2 className="text-lg font-black">Alguém não pode?</h2>
        <p className="text-sm opacity-70">
          Escolha quem avisou que não pode. O sistema tira a pessoa dos cultos em que está, sorteia substitutos e registra a troca.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <select value={pessoa} onChange={(e) => setPessoa(e.target.value)} className="campo min-w-48 flex-1" aria-label="Quem não pode">
          <option value="">Escolha a pessoa…</option>
          {escalados.map((v) => (
            <option key={v.id} value={v.id}>
              {v.nome}
            </option>
          ))}
        </select>
        <button
          className="botao"
          disabled={!pessoa}
          onClick={() => {
            const n = escalados.find((v) => v.id === pessoa)?.nome;
            if (confirm(`Tirar ${n} desta semana e sortear substitutos?`)) {
              aoConfirmar(pessoa);
              setPessoa("");
            }
          }}
        >
          Trocar
        </button>
      </div>
    </section>
  );
}

/**
 * Quantas vezes cada voluntário ativo está escalado aqui, em quantos cultos foi marcado como
 * disponível, e o peso acumulado das semanas fechadas (o sorteio prioriza quem tem menos).
 */
function Equilibrio({ semana, ativos, historico }: { semana: SemanaDoc; ativos: Voluntario[]; historico: Historico }) {
  const linhas = useMemo(() => {
    const n = new Map<string, number>();
    const disp = new Map<string, number>();
    for (const c of semana.cultos) {
      for (const v of c.vagas) if (v.pessoaId) n.set(v.pessoaId, (n.get(v.pessoaId) ?? 0) + 1);
      for (const id of c.disponiveis) disp.set(id, (disp.get(id) ?? 0) + 1);
    }
    return ativos
      .map((v) => ({ id: v.id, nome: v.nome, aqui: n.get(v.id) ?? 0, disponivel: disp.get(v.id) ?? 0, hist: historico[v.id] ?? 0 }))
      .sort((a, b) => b.aqui - a.aqui || b.hist - a.hist || a.nome.localeCompare(b.nome, "pt-BR"));
  }, [semana, ativos, historico]);
  const max = Math.max(1, ...linhas.map((l) => l.aqui));
  const parados = linhas.filter((l) => l.disponivel > 0 && l.aqui === 0).length;

  return (
    <details className="cartao group">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black">Equilíbrio</h2>
          <p className="text-sm text-suave">
            Quem está servindo mais e menos{parados ? ` · ${parados} disponíve${parados === 1 ? "l" : "is"} sem escala` : ""}.
          </p>
        </div>
        <span className="text-suave transition group-open:rotate-180" aria-hidden="true">
          ▾
        </span>
      </summary>
      <table className="mt-4 w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-suave">
            <th className="py-1 font-semibold">Voluntário</th>
            <th className="py-1 font-semibold">Aqui</th>
            <th className="hidden py-1 font-semibold sm:table-cell">Disponível em</th>
            <th className="py-1 text-right font-semibold" title="Peso das semanas fechadas: metade do anterior + escalas da semana">
              Histórico
            </th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={l.id} className="border-t border-borda">
              <td className="py-1.5 pr-2 font-semibold">{l.nome}</td>
              <td className="py-1.5 pr-2">
                <div className="flex items-center gap-2">
                  <span className="w-4 text-right font-bold tabular-nums">{l.aqui}</span>
                  <span className="h-2 rounded-full bg-marca-solida/80" style={{ width: `${(l.aqui / max) * 80}px` }} aria-hidden="true" />
                  {l.disponivel > 0 && l.aqui === 0 && <span className="text-xs font-semibold text-marca">disponível, sem escala</span>}
                </div>
              </td>
              <td className="hidden py-1.5 pr-2 text-suave tabular-nums sm:table-cell">
                {l.disponivel} de {semana.cultos.length}
              </td>
              <td className="py-1.5 text-right text-suave tabular-nums">{l.hist.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

/** Voluntários que avisaram pela "Minha escala" que não podem servir numa vaga. */
function PedidosTroca({
  pedidos,
  semana,
  nome,
  pendente,
  atender,
}: {
  pedidos: PedidoTroca[];
  semana: SemanaDoc;
  nome: Map<string, string>;
  pendente: boolean;
  atender: (pedidoId: string, aceitar: boolean) => void;
}) {
  return (
    <section className="cartao flex flex-col gap-3 border-marca">
      <div>
        <h2 className="text-lg font-black">🔁 Pedidos de troca</h2>
        <p className="text-sm text-suave">Voluntários avisaram que não podem. Sorteie um substituto ou recuse e converse com a pessoa.</p>
      </div>
      <ul className="flex flex-col gap-3">
        {pedidos.map((p) => {
          const c = semana.cultos.find((x) => x.id === p.cultoId);
          const v = c?.vagas.find((x) => x.id === p.vagaId);
          const data = c ? (c.data ?? dataNaSemana(semana.inicio, c.dia)) : undefined;
          const jaTrocado = !v || v.pessoaId !== p.voluntarioId;
          return (
            <li key={p.id} className="flex flex-col gap-2 border-t border-borda pt-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-bold">
                  {nome.get(p.voluntarioId) ?? "Voluntário"} não pode
                  <span className="font-semibold text-suave">
                    {" "}
                    · {v?.rotulo} {c?.titulo ?? "culto removido"}
                    {data ? ` · ${rotuloCurto(data)}` : c ? ` · ${DIAS[c.dia]}` : ""}
                    {c?.turno ? ` · ${c.turno}` : ""}
                  </span>
                </p>
                {p.motivo && <p className="text-sm text-suave italic">“{p.motivo}”</p>}
                {jaTrocado && <p className="text-sm font-semibold">A vaga já foi trocada. Só falta concluir o pedido.</p>}
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <button className="botao" disabled={pendente} onClick={() => atender(p.id, true)}>
                  {jaTrocado ? "Concluir" : "🎲 Sortear substituto"}
                </button>
                {!jaTrocado && (
                  <button
                    className="botao-secundario"
                    disabled={pendente}
                    onClick={() => confirm(`Recusar o pedido de ${nome.get(p.voluntarioId) ?? "voluntário"}? A pessoa continua na escala.`) && atender(p.id, false)}
                  >
                    Recusar
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Trocas registradas depois de publicar: quem saiu, quem entrou, onde, quando e quem fez. */
function HistoricoTrocas({ trocas, semana, nome }: { trocas: RegistroTroca[]; semana: SemanaDoc; nome: Map<string, string> }) {
  const onde = (t: RegistroTroca) => {
    const c = semana.cultos.find((x) => x.id === t.cultoId);
    const v = c?.vagas.find((x) => x.id === t.vagaId);
    return c ? `${v?.rotulo ?? ""} ${c.titulo}${c.turno ? ` · ${c.turno}` : ""}`.trim() : "culto removido";
  };
  const quando = (iso: string) =>
    new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Fortaleza" });
  return (
    <details className="cartao group">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black">Trocas registradas</h2>
          <p className="text-sm text-suave">
            {trocas.length} troca{trocas.length === 1 ? "" : "s"} depois de publicar.
          </p>
        </div>
        <span className="text-suave transition group-open:rotate-180" aria-hidden="true">
          ▾
        </span>
      </summary>
      <ul className="mt-3 flex flex-col gap-2 text-sm">
        {trocas.map((t) => (
          <li key={t.id} className="flex flex-wrap items-baseline gap-x-2 border-t border-borda pt-2">
            <span className="font-semibold">{onde(t)}</span>
            <span>
              <span className="text-suave line-through">{t.saiu ? (nome.get(t.saiu) ?? "?") : "—"}</span> →{" "}
              <span className="font-bold">{t.entrou ? (nome.get(t.entrou) ?? "?") : "ninguém disponível"}</span>
            </span>
            <span className="text-xs text-suave">
              {quando(t.criadoEm)} · {t.feitaPor}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

function ImagemEscala({ semana, nome }: { semana: SemanaDoc; nome: (id: string) => string | undefined }) {
  const [url, setUrl] = useState<string | null>(null);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [gerando, setGerando] = useState(false);
  const [versao, setVersao] = useState<string | null>(null); // semana usada na imagem atual
  const atual = JSON.stringify([semana.titulo, semana.referencia, semana.versiculo, semana.inicio, semana.fim, semana.cultos]);
  const desatualizada = url !== null && versao !== atual;

  async function gerar() {
    setGerando(true);
    try {
      const canvas = document.createElement("canvas");
      await desenharEscala(canvas, semana, nome);
      const blob = await new Promise<Blob>((ok, erro) => canvas.toBlob((b) => (b ? ok(b) : erro()), "image/png"));
      const nomeArquivo = `escala-${(semana.referencia || semana.titulo).replace(/[^\p{L}\p{N}]+/gu, "-").toLowerCase()}.png`;
      if (url) URL.revokeObjectURL(url);
      setUrl(URL.createObjectURL(blob));
      setArquivo(new File([blob], nomeArquivo, { type: "image/png" }));
      setVersao(atual);
    } finally {
      setGerando(false);
    }
  }

  const podeCompartilhar = arquivo !== null && typeof navigator !== "undefined" && !!navigator.canShare?.({ files: [arquivo] });

  return (
    <section className="cartao flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black">Imagem para o WhatsApp</h2>
          <p className="text-sm text-suave">1080×1350, fundo branco, com o logo.</p>
        </div>
        <button className={url && !desatualizada ? "botao-secundario" : "botao"} disabled={gerando} onClick={gerar}>
          {gerando ? "Gerando…" : url ? (desatualizada ? "Atualizar imagem" : "Gerar de novo") : "Gerar imagem"}
        </button>
      </div>
      {url && (
        <>
          {desatualizada && <p className="text-sm font-semibold text-marca">A escala mudou depois desta imagem. Atualize antes de enviar.</p>}
          {/* eslint-disable-next-line @next/next/no-img-element -- imagem gerada na hora (blob) */}
          <img
            src={url}
            alt="Pré-visualização da escala"
            width={1080}
            height={1350}
            className={`mx-auto w-full max-w-sm rounded-xl border border-borda shadow-lg ${desatualizada ? "opacity-50" : ""}`}
          />
          <div className="flex flex-wrap justify-center gap-2">
            <a href={url} download={arquivo?.name} className="botao">
              Baixar PNG
            </a>
            {podeCompartilhar && (
              <button className="botao-secundario" onClick={() => navigator.share({ files: [arquivo!], title: semana.titulo }).catch(() => {})}>
                Compartilhar…
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function SugestoesAvisos({ sugestoes, pendente, adicionar }: { sugestoes: Sugestao[]; pendente: boolean; adicionar: (ids: string[]) => void }) {
  return (
    <section className="cartao flex flex-col gap-3 border-marca" aria-labelledby="titulo-sugestoes-avisos">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="titulo-sugestoes-avisos" className="text-lg font-black">
            📣 Programações dos avisos
          </h2>
          <p className="text-sm text-suave">Anunciadas para esta semana e ainda sem culto aqui. Entram com as vagas do culto parecido mais recente.</p>
        </div>
        {sugestoes.length > 1 && (
          <button className="botao" disabled={pendente} onClick={() => adicionar(sugestoes.map((s) => s.id))}>
            Adicionar todas
          </button>
        )}
      </div>
      <ul className="flex flex-wrap gap-2">
        {sugestoes.map((s) => (
          <li key={s.id} className="flex items-center gap-2 rounded-xl border border-borda py-1 pr-1 pl-3 text-sm">
            <span>
              <strong>{s.titulo}</strong> · {rotuloCurto(s.data)}
              {s.turno ? ` · ${s.turno}` : ""}
            </span>
            <button className="botao-secundario !min-h-8 px-3 !py-1 text-xs" disabled={pendente} onClick={() => adicionar([s.id])}>
              + Adicionar
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function TextoWhatsApp({ texto }: { texto: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <section className="cartao flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-black">Texto para o WhatsApp</h2>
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
      </div>
      <pre className="max-h-96 overflow-auto rounded-xl border border-borda bg-fundo p-3 font-sans text-sm whitespace-pre-wrap">{texto}</pre>
    </section>
  );
}
