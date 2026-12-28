// GET /pops/<id>/arquivo → o arquivo do POP, lido pelo leitor do portal. Com ?baixar=1 (e sempre no PowerPoint), baixa.
import { usuarioAtual } from "@/lib/auth/servidor.ts";
import { pode } from "@/lib/auth/permissoes.ts";
import { conteudoDoPop, lerPop } from "@/lib/dados/pops.ts";

const MIME = { pdf: "application/pdf", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation" };

export async function GET(req: Request, { params }: RouteContext<"/pops/[id]/arquivo">) {
  const u = await usuarioAtual();
  if (!u) return new Response("Entre no portal para abrir este POP.", { status: 401 });
  if (!pode(u, "pop", "ver")) return new Response("Sua conta não pode ler os POPs.", { status: 403 });
  const pop = await lerPop((await params).id);
  if (!pop) return new Response("Este POP não existe mais.", { status: 404 });

  // Guarda no aparelho, mas confere a cada leitura se ainda vale (login, permissão e versão).
  const cache = { ETag: `"${pop.arquivoId}"`, "Cache-Control": "private, no-cache" };
  const baixar = pop.tipo !== "pdf" || new URL(req.url).searchParams.has("baixar");
  if (!baixar && req.headers.get("if-none-match")?.includes(pop.arquivoId)) return new Response(null, { status: 304, headers: cache });
  const conteudo = await conteudoDoPop(pop);
  if (!conteudo) return new Response("Este POP não existe mais.", { status: 404 });

  const nome = `${[pop.codigo, pop.titulo].filter(Boolean).join(" - ")}${pop.versao ? ` (v${pop.versao})` : ""}.${pop.tipo}`.replace(/[\\/:*?"<>|]/g, "-");
  const nomeUtf8 = encodeURIComponent(nome).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return new Response(conteudo, {
    headers: {
      "Content-Type": MIME[pop.tipo],
      "Content-Disposition": `${baixar ? "attachment" : "inline"}; filename="pop.${pop.tipo}"; filename*=UTF-8''${nomeUtf8}`,
      "X-Content-Type-Options": "nosniff",
      ...cache,
    },
  });
}
