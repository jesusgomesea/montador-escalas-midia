// Regras dos POPs que valem na tela e no servidor (sem acesso a dados).
export const TAMANHO_MAXIMO = 4 * 1024 * 1024;
export type TipoArquivo = "pdf" | "pptx";
export const nomeTipo: Record<TipoArquivo, string> = { pdf: "PDF", pptx: "PowerPoint" };

/** Confere a extensão e o começo do arquivo: PDF começa com "%PDF-" e .pptx é um zip ("PK"). */
export function tipoDoArquivo(nome: string, inicio: Uint8Array): TipoArquivo | null {
  const comeca = (s: string) => [...s].every((c, i) => inicio[i] === c.charCodeAt(0));
  if (/\.pdf$/i.test(nome) && comeca("%PDF-")) return "pdf";
  if (/\.pptx$/i.test(nome) && comeca("PK\x03\x04")) return "pptx";
  return null;
}

/** "POP-MID-001 - Uso do portal (v1.2).pptx" → código, título e versão, para já preencher a ficha. */
export function lerNomeArquivo(nome: string): { codigo: string; titulo: string; versao: string } {
  let resto = nome.replace(/\.[a-z0-9]+$/i, "").replace(/_/g, " ").trim();
  const versao = resto.match(/\(?\bv(?:ers[ãa]o)?\.?\s*(\d+(?:\.\d+)*)\)?\s*$/i);
  if (versao) resto = resto.slice(0, versao.index).trim();
  const codigo = resto.match(/^POP(?:-[a-z0-9]+)+/i);
  if (codigo) resto = resto.slice(codigo[0].length);
  return { codigo: codigo?.[0].toUpperCase() ?? "", titulo: resto.replace(/^[\s\-–—:]+|[\s\-–—:]+$/g, ""), versao: versao?.[1] ?? "" };
}

export const tamanhoLegivel = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`;
