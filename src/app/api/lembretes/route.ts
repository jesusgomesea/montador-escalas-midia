// Chamada uma vez por dia pela tarefa agendada (netlify/functions/lembretes.mjs).
import { autorizado, enviarLembretes } from "@/lib/dados/notificacoes.ts";
import { hoje } from "@/lib/escala/datas.ts";

export async function POST(req: Request) {
  if (!autorizado(req.headers.get("authorization"))) return new Response("Não autorizado", { status: 401 });
  return Response.json(await enviarLembretes(hoje()));
}
