// GET /pops/<id>/arquivo → o arquivo do POP. PDF abre no navegador; PowerPoint é baixado.
import { usuarioAtual } from "@/lib/auth/servidor.ts";
import { pode } from "@/lib/auth/permissoes.ts";
import { abrirPop } from "@/lib/dados/pops.ts";

const MIME = { pdf: "application/pdf", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation" };

export async function GET(_req: Request, { params }: RouteContext<"/pops/[id]/arquivo">) {
  const u = await usuarioAtual();
  if (!u) return new Response("Entre no portal para abrir este POP.", { status: 401 });
  if (!pode(u, "pop", "ver")) return new Response("Sua conta não pode ler os POPs.", { status: 403 });
  const achado = await abrirPop((await params).id);
  if (!achado) return new Response("Este POP não existe mais.", { status: 404 });

  const { pop, conteudo } = achado;
  const nome = `${[pop.codigo, pop.titulo].filter(Boolean).join(" - ")}${pop.versao ? ` (v${pop.versao})` : ""}.${pop.tipo}`.replace(/[\\/:*?"<>|]/g, "-");
  const nomeUtf8 = encodeURIComponent(nome).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return new Response(conteudo, {
    headers: {
      "Content-Type": MIME[pop.tipo],
      "Content-Disposition": `${pop.tipo === "pdf" ? "inline" : "attachment"}; filename="pop.${pop.tipo}"; filename*=UTF-8''${nomeUtf8}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
