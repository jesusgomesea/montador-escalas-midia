// Tela do voluntário: as próprias escalas, quando pode servir e pedidos de troca.
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { exigirUsuario } from "@/lib/auth/servidor.ts";
import { pode } from "@/lib/auth/permissoes.ts";
import { lerSemana, listarFuncoes, listarPedidos, listarSemanas, listarVoluntarios } from "@/lib/dados/escala.ts";
import { dataNaSemana, ddmm, hoje, periodo, rotuloLongo, somarDias } from "@/lib/escala/datas.ts";
import { aindaValem, minhasVagas } from "@/lib/escala/minha.ts";
import { DIAS } from "@/lib/escala/operacoes.ts";
import { Topo } from "../topo";
import { PainelVoluntario, type CultoDisponivel, type ItemPedido, type ItemVaga } from "./painel";

export const metadata: Metadata = { title: "Minha escala · Mídia IBN Teresina" };

export default function PaginaMinhaEscala() {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-4 sm:px-6 lg:px-10">
      <Suspense fallback={<p className="text-sm text-suave">Carregando sua escala…</p>}>
        <Conteudo />
      </Suspense>
    </main>
  );
}

async function Conteudo() {
  const u = await exigirUsuario();
  const cabecalho = (
    <>
      <Topo usuario={u} />
      <div>
        <h1 className="text-3xl font-black tracking-tight">Olá, {u.nome.split(" ")[0]}</h1>
        <p className="text-sm text-suave">
          Sua escala no Ministério de Mídia ·{" "}
          <Link href="/conta" className="-my-2 inline-block py-2 font-semibold underline-offset-2 hover:text-marca hover:underline">
            Minha conta
          </Link>
        </p>
      </div>
    </>
  );

  if (!pode(u, "pessoal", "ver") || !u.voluntarioId)
    return (
      <>
        {cabecalho}
        <section className="cartao flex flex-col gap-2">
          <h2 className="text-xl font-black">Sua conta ainda não está ligada a um voluntário</h2>
          <p className="text-sm text-suave">Peça ao Admin para ligar sua conta ao seu nome no cadastro de voluntários. Enquanto isso, veja a escala publicada.</p>
          <Link href="/escala" className="botao-secundario self-start">
            Ver a escala publicada
          </Link>
        </section>
      </>
    );

  const eu = u.voluntarioId;
  const dia = hoje();
  const [resumos, voluntarios, funcoes, pedidos] = await Promise.all([listarSemanas(), listarVoluntarios(), listarFuncoes(), listarPedidos()]);
  const registros = await Promise.all(aindaValem(resumos, dia).map((s) => lerSemana(s.id)));
  const semanas = registros.flatMap((r) => (r ? [r.dados] : []));
  const nome = new Map(voluntarios.map((v) => [v.id, v.nome]));
  const nomeFuncao = new Map(funcoes.map((f) => [f.id, f.nome]));
  const meuCadastro = voluntarios.find((v) => v.id === eu);

  const vagas: ItemVaga[] = minhasVagas(semanas, eu, dia).map((m) => ({
    chave: `${m.semanaId}:${m.vagaId}`,
    semanaId: m.semanaId,
    cultoId: m.cultoId,
    vagaId: m.vagaId,
    escala: m.semanaTitulo,
    evento: m.evento,
    quando: m.data ? rotuloLongo(m.data) : DIAS[m.dia],
    hoje: m.data === dia,
    culto: m.cultoTitulo,
    turno: m.turno,
    rotulo: m.rotulo,
    nomeFuncao: (m.funcaoId && nomeFuncao.get(m.funcaoId)) || "",
    colegas: m.colegas.map((c) => ({ rotulo: c.rotulo, nome: c.pessoaId ? (nome.get(c.pessoaId) ?? "—") : "a definir" })),
  }));

  // Pedidos meus: abertos e os resolvidos nos últimos 14 dias.
  const limite = somarDias(dia, -14);
  const meusPedidos: ItemPedido[] = pedidos
    .filter((p) => p.voluntarioId === eu && p.status !== "cancelado" && (p.status === "pendente" || (p.resolvidoEm ?? "").slice(0, 10) >= limite))
    .map((p) => {
      const s = semanas.find((x) => x.id === p.semanaId);
      const c = s?.cultos.find((x) => x.id === p.cultoId);
      const data = c ? (c.data ?? dataNaSemana(s?.inicio, c.dia)) : undefined;
      return {
        id: p.id,
        semanaId: p.semanaId,
        vagaChave: `${p.semanaId}:${p.vagaId}`,
        status: p.status as ItemPedido["status"],
        onde: c ? `${c.titulo}${data ? ` · ${rotuloLongo(data)}` : ""}` : "Culto",
        motivo: p.motivo,
        substituto: p.substitutoId ? (nome.get(p.substitutoId) ?? null) : null,
      };
    });

  // Escalas em montagem: o voluntário marca em quais cultos pode servir.
  const emMontagem = semanas
    .filter((s) => s.status === "rascunho" && s.cultos.length > 0)
    .map((s) => {
      const evento = s.tipo === "evento";
      return {
        id: s.id,
        titulo: s.titulo,
        evento,
        quando: evento && s.inicio ? periodo(s.inicio, s.fim) : s.inicio ? `${ddmm(s.inicio)} a ${ddmm(somarDias(s.inicio, 6))}` : "",
        cultos: s.cultos.map(
          (c): CultoDisponivel => {
            const data = c.data ?? dataNaSemana(s.inicio, c.dia);
            return { id: c.id, titulo: c.titulo, turno: c.turno, quando: data ? rotuloLongo(data) : DIAS[c.dia], marcado: c.disponiveis.includes(eu) };
          },
        ),
      };
    });

  return (
    <>
      {cabecalho}
      {meuCadastro && !meuCadastro.ativo && (
        <p role="alert" className="cartao border-marca text-sm font-semibold text-marca">
          Seu cadastro de voluntário está inativo no momento, então você não entra nos sorteios. Fale com um líder.
        </p>
      )}
      <PainelVoluntario
        vagas={vagas}
        pedidos={meusPedidos}
        emMontagem={emMontagem}
        podeDisponibilidade={pode(u, "pessoal", "disponibilidade") && !!meuCadastro?.ativo}
        podeTroca={pode(u, "pessoal", "troca")}
      />
      <Link href="/escala" className="botao-secundario self-start">
        Ver a escala completa da equipe →
      </Link>
    </>
  );
}
