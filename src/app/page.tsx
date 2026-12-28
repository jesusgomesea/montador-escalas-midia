import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { usuarioAtual, type Sessao } from "@/lib/auth/servidor.ts";
import { Landing } from "./landing";
import { pode } from "@/lib/auth/permissoes.ts";
import { confirmacoesValidas, lerSemana, listarModelos, listarPedidos, listarSemanas, listarVoluntarios, type ResumoSemana } from "@/lib/dados/escala.ts";
import { ddmm, hoje, periodo, somarDias } from "@/lib/escala/datas.ts";
import { aindaValem } from "@/lib/escala/minha.ts";
import { faltamConfirmar, quandoEh } from "@/lib/escala/pendencias.ts";
import { FaltaConfirmar, type LinhaPendente } from "./falta-confirmar";
import { NovaSemana } from "./nova-semana";
import { programacoesEntre } from "@/lib/dados/quadros-avisos.ts";
import { ListaAvisos } from "./avisos";
import { avisosNaoLidos } from "./avisos-dados";
import { MinhaEscala } from "./minha-escala/conteudo";
import { Icone } from "./icones";
import { Secao } from "./secao";
import { SeloStatus } from "./selo-status";
import { Topo } from "./topo";

export default function Inicio() {
  return (
    <Suspense fallback={<p className="p-6 text-sm opacity-60">Carregando…</p>}>
      <Painel />
    </Suspense>
  );
}

async function Painel() {
  const u = await usuarioAtual();
  if (!u) return <Landing />; // sem login: página de apresentação
  // Quem não vê as escalas da equipe (o voluntário) vai direto para a própria escala.
  if (!pode(u, "escala", "ver")) redirect(u.voluntarioId ? "/minha-escala" : "/conta");
  return (
    <main className="pagina">
      <PainelLogado u={u} />
    </main>
  );
}

async function PainelLogado({ u }: { u: Sessao }) {
  const cobra = pode(u, "escala", "trocar");
  const [escalas, modelos, pedidos, avisos, programacoes, voluntarios] = await Promise.all([
    listarSemanas(),
    listarModelos(),
    listarPedidos(),
    avisosNaoLidos(u),
    pode(u, "escala", "editar") ? programacoesEntre(somarDias(hoje(), -7), somarDias(hoje(), 60)) : Promise.resolve([]),
    cobra ? listarVoluntarios() : Promise.resolve([]),
  ]);
  // Pedidos de troca esperando o líder, por escala.
  const pendentes = new Map<string, number>();
  for (const p of pedidos) if (p.status === "pendente") pendentes.set(p.semanaId, (pendentes.get(p.semanaId) ?? 0) + 1);
  // Quem ainda não confirmou que viu (sem quem já pediu troca).
  const publicadas = cobra ? aindaValem(escalas, hoje()).filter((s) => s.status === "publicada") : [];
  const docs = (await Promise.all(publicadas.map((s) => lerSemana(s.id)))).flatMap((r) => (r ? [r.dados] : []));
  const comPedido = new Set(pedidos.filter((p) => p.status === "pendente").map((p) => `${p.semanaId}:${p.vagaId}`));
  const cadastro = new Map(voluntarios.map((v) => [v.id, v]));
  const faltam = faltamConfirmar(docs, await confirmacoesValidas(docs), hoje(), comPedido).flatMap((p): LinhaPendente[] => {
    const v = cadastro.get(p.pessoaId);
    return v ? [{ id: v.id, nome: v.nome, telefone: v.telefone, vagas: p.vagas.map((x) => ({ chave: x.vagaId, semanaId: x.semanaId, texto: `${x.rotulo} ${x.culto} · ${quandoEh(x)}` })) }] : [];
  });
  const eventos = escalas.filter((s) => s.tipo === "evento");
  const semanas = escalas.filter((s) => s.tipo !== "evento");
  // Semanas fechadas ficam recolhidas no fim: o painel mostra primeiro o que ainda dá trabalho.
  const semanasAbertas = semanas.filter((s) => s.status !== "fechada");
  const semanasFechadas = semanas.filter((s) => s.status === "fechada");
  const dia = hoje();
  // Eventos que ainda não acabaram aparecem primeiro, do mais próximo ao mais distante.
  const proximos = eventos.filter((e) => (e.fim ?? e.inicio ?? "9999") >= dia).sort((a, b) => (a.inicio ?? "").localeCompare(b.inicio ?? ""));
  const passados = eventos.filter((e) => !proximos.includes(e));

  const itens = (lista: ResumoSemana[]) => lista.map((s) => <ItemEscala key={s.id} s={s} pedidos={pendentes.get(s.id) ?? 0} />);

  return (
    <>
      <Topo usuario={u} />
      <header className="cabecalho-pagina">
        <h1 className="titulo-pagina">Olá, {u.nome.split(" ")[0]}</h1>
        {pode(u, "escala", "editar") && <NovaSemana modelos={modelos.map((m) => ({ id: m.id, nome: m.nome }))} programacoes={programacoes} />}
      </header>

      <ListaAvisos avisos={avisos} />
      <FaltaConfirmar linhas={faltam} />

      {proximos.length > 0 && (
        <Secao titulo="Próximos eventos">
          <div className="lista">{itens(proximos)}</div>
        </Secao>
      )}

      <Secao titulo="Semanas">
        {semanas.length === 0 && <p className="apoio">Nenhuma semana ainda. Crie a primeira acima.</p>}
        {semanas.length > 0 && semanasAbertas.length === 0 && <p className="apoio">Todas as semanas estão fechadas. Crie a próxima acima.</p>}
        <div className="lista">{itens(semanasAbertas)}</div>
        {semanasFechadas.length > 0 && (
          <details className={semanasAbertas.length ? "mt-2 border-t border-borda pt-3" : "mt-3"}>
            <summary className="botao-texto">
              {semanasFechadas.length} semana{semanasFechadas.length === 1 ? " fechada" : "s fechadas"}
              <Icone nome="abre" className="seta-abre size-4" />
            </summary>
            <div className="lista mt-3">{itens(semanasFechadas)}</div>
          </details>
        )}
      </Secao>

      {passados.length > 0 && (
        <Secao titulo="Eventos anteriores">
          <div className="lista">{itens(passados)}</div>
        </Secao>
      )}

      {/* Admin/Líder que também serve: vê a própria escala igual aos voluntários. */}
      {u.voluntarioId && pode(u, "pessoal", "ver") ? (
        <div className="mt-10" role="region" aria-label="Sua escala como voluntário">
          <h2 className="titulo-pagina pb-8 !text-[2rem]">Sua escala</h2>
          <MinhaEscala u={u} eu={u.voluntarioId} />
        </div>
      ) : (
        pode(u, "usuario", "editar") && (
          <p className="apoio border-t border-borda pt-8">
            Você também serve nas escalas?{" "}
            <Link href="/usuarios" className="link text-texto">
              Ligue sua conta ao seu nome em Usuários
            </Link>{" "}
            para ver sua escala aqui.
          </p>
        )
      )}
    </>
  );
}

/** Uma escala por linha: quando, o que é, o que falta e em que pé está. */
function ItemEscala({ s, pedidos }: { s: ResumoSemana; pedidos: number }) {
  const evento = s.tipo === "evento";
  const quando = evento && s.inicio ? periodo(s.inicio, s.fim) : s.inicio ? `${ddmm(s.inicio)} a ${ddmm(somarDias(s.inicio, 6))}` : null;
  const faltam = s.status === "publicada" ? s.vagas - s.preenchidas : 0;
  return (
    <Link href={`/semanas/${s.id}`} className="group grid grid-cols-[1fr_auto] items-baseline gap-x-6 gap-y-1 py-5 first:pt-0 sm:grid-cols-[9.5rem_1fr_auto]">
      <p className="titulo-item col-span-2 tabular-nums sm:col-span-1">{quando ?? "Sem data"}</p>
      <div className="min-w-0">
        <p className="font-semibold underline-offset-4 group-hover:underline">{s.titulo}</p>
        <p className="apoio">
          {[s.referencia, `${s.cultos} ${evento ? "programaç" + (s.cultos === 1 ? "ão" : "ões") : "culto" + (s.cultos === 1 ? "" : "s")}`, `${s.preenchidas}/${s.vagas} vagas`]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {faltam > 0 && (
          <p className="text-[0.9375rem] font-semibold text-marca">
            {faltam} vaga{faltam === 1 ? "" : "s"} sem ninguém
          </p>
        )}
        {pedidos > 0 && (
          <p className="text-[0.9375rem] font-semibold text-marca">
            {pedidos} pedido{pedidos === 1 ? "" : "s"} de troca
          </p>
        )}
      </div>
      <SeloStatus status={s.status} />
    </Link>
  );
}
