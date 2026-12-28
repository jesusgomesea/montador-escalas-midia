// GET /minha-escala/agenda → arquivo .ics com as próximas escalas publicadas de quem está logado.
import { usuarioAtual } from "@/lib/auth/servidor.ts";
import { pode } from "@/lib/auth/permissoes.ts";
import { lerSemana, listarFuncoes, listarSemanas, listarVoluntarios } from "@/lib/dados/escala.ts";
import { gerarIcs } from "@/lib/escala/agenda.ts";
import { hoje } from "@/lib/escala/datas.ts";
import { aindaValem, minhasVagas } from "@/lib/escala/minha.ts";

export async function GET() {
  const u = await usuarioAtual();
  if (!u) return new Response("Entre no portal para baixar sua agenda.", { status: 401 });
  if (!u.voluntarioId || !pode(u, "pessoal", "ver")) return new Response("Sua conta não está ligada a um voluntário.", { status: 403 });

  const dia = hoje();
  const [resumos, voluntarios, funcoes] = await Promise.all([listarSemanas(), listarVoluntarios(), listarFuncoes()]);
  const semanas = (await Promise.all(aindaValem(resumos, dia).map((s) => lerSemana(s.id)))).flatMap((r) => (r ? [r.dados] : []));
  const nome = new Map(voluntarios.map((v) => [v.id, v.nome]));
  const nomeFuncao = new Map(funcoes.map((f) => [f.id, f.nome]));

  const itens = minhasVagas(semanas, u.voluntarioId, dia)
    .filter((m) => m.data) // sem data não dá para pôr na agenda
    .map((m) => {
      const funcao = (m.funcaoId && nomeFuncao.get(m.funcaoId)) || m.rotulo;
      const colegas = m.colegas.map((c) => `${c.rotulo} ${c.pessoaId ? (nome.get(c.pessoaId) ?? "—") : "a definir"}`).join("\n");
      return {
        uid: `${m.semanaId}-${m.vagaId}`,
        titulo: `${m.aprendiz ? "Treinamento: " : ""}${m.rotulo} ${funcao} · ${m.cultoTitulo}`,
        descricao: `Escala: ${m.semanaTitulo}${m.turno ? `\nTurno: ${m.turno}` : ""}${colegas ? `\n\nServindo junto:\n${colegas}` : ""}`,
        data: m.data!,
        turno: m.turno,
      };
    });

  return new Response(gerarIcs(itens), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="minha-escala-midia.ics"',
      "Cache-Control": "no-store",
    },
  });
}
