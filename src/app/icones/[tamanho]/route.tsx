// GET /icones/192, /icones/512 e /icones/maskable (com margem de segurança para ícones recortados em círculo).
import { ImageResponse } from "next/og";
import { DesenhoIcone } from "../../icone-desenho";

export async function GET(_req: Request, { params }: { params: Promise<{ tamanho: string }> }) {
  const { tamanho } = await params;
  const lado = tamanho === "192" ? 192 : 512;
  if (!["192", "512", "maskable"].includes(tamanho)) return new Response("Não encontrado", { status: 404 });
  return new ImageResponse(<DesenhoIcone tamanho={lado} margem={tamanho === "maskable" ? 0.12 : 0} />, {
    width: lado,
    height: lado,
    headers: { "Cache-Control": "public, max-age=86400" },
  });
}
