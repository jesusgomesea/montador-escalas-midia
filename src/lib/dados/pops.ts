// POPs (procedimentos do ministério): a ficha fica em pops/<id> e o arquivo em pops-arquivos/<id>/<arquivoId>.
// Atualizar troca o arquivo: vale sempre a última versão publicada.
import { alterar, apagar, gravar, gravarArquivo, ler, lerArquivo, listar, novoId } from "./armazem.ts";
import { tipoDoArquivo, TAMANHO_MAXIMO, type TipoArquivo } from "../pops.ts";

export type Pop = {
  id: string;
  codigo: string; // "POP-MID-001" (opcional)
  titulo: string;
  versao: string; // "1.2" (opcional)
  descricao: string;
  arquivoId: string;
  tipo: TipoArquivo;
  tamanho: number;
  atualizadoEm: string;
  atualizadoPor: string;
};
export type FichaPop = Pick<Pop, "codigo" | "titulo" | "versao" | "descricao">;
export type ArquivoEnviado = { nome: string; conteudo: ArrayBuffer };

const chave = (id: string) => `pops/${id}`;
const chaveArquivo = (id: string, arquivoId: string) => `pops-arquivos/${id}/${arquivoId}`;
const idValido = (id: string) => /^[a-f0-9]{16}$/.test(id);

function limparFicha(f: FichaPop): FichaPop {
  const limpo = (v: string, max: number) => v.replace(/\s+/g, " ").trim().slice(0, max);
  const ficha = { codigo: limpo(f.codigo, 30).toUpperCase(), titulo: limpo(f.titulo, 120), versao: limpo(f.versao, 12), descricao: limpo(f.descricao, 300) };
  if (!ficha.titulo) throw new Error("Escreva o título do POP.");
  return ficha;
}

async function guardar(id: string, a: ArquivoEnviado): Promise<Pick<Pop, "arquivoId" | "tipo" | "tamanho">> {
  if (a.conteudo.byteLength > TAMANHO_MAXIMO) throw new Error("O arquivo passa de 4 MB. Salve em PDF ou diminua as imagens.");
  const tipo = tipoDoArquivo(a.nome, new Uint8Array(a.conteudo, 0, Math.min(8, a.conteudo.byteLength)));
  if (!tipo) throw new Error("Envie um arquivo em PDF ou PowerPoint (.pptx).");
  const arquivoId = novoId();
  await gravarArquivo(chaveArquivo(id, arquivoId), a.conteudo);
  return { arquivoId, tipo, tamanho: a.conteudo.byteLength };
}

export async function listarPops(): Promise<Pop[]> {
  const nome = (p: Pop) => `${p.codigo || "~"} ${p.titulo}`; // sem código vai para o fim
  return (await listar<Pop>("pops/")).sort((a, b) => nome(a).localeCompare(nome(b), "pt-BR", { numeric: true }));
}

export async function criarPop(f: FichaPop, arquivo: ArquivoEnviado, por: string): Promise<Pop> {
  const ficha = limparFicha(f);
  const id = novoId();
  const pop: Pop = { id, ...ficha, ...(await guardar(id, arquivo)), atualizadoEm: new Date().toISOString(), atualizadoPor: por };
  await gravar(chave(id), pop);
  return pop;
}

/** Muda a ficha e, se vier um arquivo novo, troca o anterior (só depois de o novo estar salvo). */
export async function atualizarPop(id: string, f: FichaPop, arquivo: ArquivoEnviado | null, por: string): Promise<Pop> {
  const ficha = limparFicha(f);
  if (!idValido(id) || !(await ler<Pop>(chave(id)))) throw new Error("Este POP não existe mais.");
  const novo = arquivo ? await guardar(id, arquivo) : null;
  let anterior = "";
  const pop = await alterar<Pop>(chave(id), (p) => {
    anterior = p.arquivoId;
    return { ...p, ...ficha, ...novo, atualizadoEm: new Date().toISOString(), atualizadoPor: por };
  });
  if (novo) await apagar(chaveArquivo(id, anterior));
  return pop;
}

export async function removerPop(id: string): Promise<void> {
  if (!idValido(id)) return;
  const r = await ler<Pop>(chave(id));
  if (!r) return;
  await apagar(chave(id));
  await apagar(chaveArquivo(id, r.dados.arquivoId));
}

export async function abrirPop(id: string): Promise<{ pop: Pop; conteudo: ArrayBuffer } | null> {
  if (!idValido(id)) return null;
  const r = await ler<Pop>(chave(id));
  const conteudo = r && (await lerArquivo(chaveArquivo(id, r.dados.arquivoId)));
  return r && conteudo ? { pop: r.dados, conteudo } : null;
}
