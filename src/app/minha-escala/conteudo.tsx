// A escala de quem está ligado a um voluntário. Usada em /minha-escala e no painel do
// Admin/Líder que também serve (assim todo mundo vê a própria escala do mesmo jeito).
import { pode } from "@/lib/auth/permissoes.ts";
import type { Sessao } from "@/lib/auth/servidor.ts";
import { confirmacoesValidas, lerSemana, listarFuncoes, listarPedidos, listarSemanas, listarVoluntarios } from "@/lib/dados/escala.ts";
import { dataNaSemana, ddmm, hoje, periodo, rotuloLongo, somarDias } from "@/lib/escala/datas.ts";
import { totalItens } from "@/lib/escala/checklist.ts";
import { aindaValem, minhasVagas } from "@/lib/escala/minha.ts";
import { DIAS } from "@/lib/escala/operacoes.ts";
import { PainelVoluntario, type CultoDisponivel, type ItemPedido, type ItemVaga } from "./painel";

export async function MinhaEscala({ u, eu }: { u: Sessao; eu: string }) {
  const dia = hoje();
  const [resumos, voluntarios, funcoes, pedidos] = await Promise.all([listarSemanas(), listarVoluntarios(), listarFuncoes(), listarPedidos()]);
  const registros = await Promise.all(aindaValem(resumos, dia).map((s) => lerSemana(s.id)));
  const semanas = registros.flatMap((r) => (r ? [r.dados] : []));
  const nome = new Map(voluntarios.map((v) => [v.id, v.nome]));
  const nomeFuncao = new Map(funcoes.map((f) => [f.id, f.nome]));
  const checklistDe = new Map(funcoes.map((f) => [f.id, f.checklist]));
  const meuCadastro = voluntarios.find((v) => v.id === eu);
  const confirmadas = await confirmacoesValidas(semanas.filter((s) => s.status === "publicada"));
  const minhasDatas = (meuCadastro?.indisponivel ?? []).filter((x) => x.data >= dia);
  const motivoNaData = new Map(minhasDatas.map((x) => [x.data, x.motivo || "você avisou que não pode"]));

  const vagas: ItemVaga[] = minhasVagas(semanas, eu, dia).map((m) => ({
    chave: `${m.semanaId}:${m.vagaId}`,
    semanaId: m.semanaId,
    cultoId: m.cultoId,
    vagaId: m.vagaId,
    escala: m.semanaTitulo,
    evento: m.evento,
    quando: m.data ? rotuloLongo(m.data) : DIAS[m.dia],
    hoje: m.data === dia,
    confirmada: confirmadas.has(`${m.semanaId}:${m.vagaId}`),
    culto: m.cultoTitulo,
    turno: m.turno,
    rotulo: m.rotulo,
    nomeFuncao: (m.funcaoId && nomeFuncao.get(m.funcaoId)) || "",
    ...(m.aprendiz ? { aprendiz: true } : {}),
    ...(m.acompanhanteId ? { acompanhante: nome.get(m.acompanhanteId) ?? "—" } : {}),
    ...(m.funcaoId && totalItens(checklistDe.get(m.funcaoId)) ? { checklist: checklistDe.get(m.funcaoId) } : {}),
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
        cultos: s.cultos.map((c): CultoDisponivel => {
          const data = c.data ?? dataNaSemana(s.inicio, c.dia);
          return { id: c.id, titulo: c.titulo, turno: c.turno, quando: data ? rotuloLongo(data) : DIAS[c.dia], marcado: c.disponiveis.includes(eu), ...(data && motivoNaData.has(data) ? { bloqueado: motivoNaData.get(data) } : {}) };
        }),
      };
    });

  return (
    <>
      {meuCadastro && !meuCadastro.ativo && (
        <p role="alert" className="mb-8 border-t border-borda pt-6 font-semibold text-marca">
          Seu cadastro de voluntário está inativo no momento, então você não entra nos sorteios. Fale com um líder.
        </p>
      )}
      <PainelVoluntario
        vagas={vagas}
        pedidos={meusPedidos}
        emMontagem={emMontagem}
        podeDisponibilidade={pode(u, "pessoal", "disponibilidade") && !!meuCadastro?.ativo}
        podeTroca={pode(u, "pessoal", "troca")}
        indisponivel={minhasDatas}
      />
    </>
  );
}
