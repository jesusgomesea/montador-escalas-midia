// Ajustes de permissão feitos pelo Admin (config/permissoes). Sem o arquivo, vale o padrão.
import { apagar, gravar, ler } from "./armazem.ts";
import { completarConfig, normalizarPermissoes, PAPEIS_EDITAVEIS, RECURSOS, type ConfigPermissoes } from "../auth/permissoes.ts";

type Arquivo = { papeis: ConfigPermissoes; recursos?: string[]; atualizadoEm: string; atualizadoPor: string };
const CHAVE = "config/permissoes";

export async function lerConfigPermissoes(): Promise<(Arquivo & { ajustado: true }) | null> {
  const r = await ler<Arquivo>(CHAVE);
  return r ? { ...r.dados, papeis: completarConfig(r.dados.papeis, r.dados.recursos), ajustado: true } : null;
}

export async function salvarConfigPermissoes(bruto: unknown, por: string): Promise<ConfigPermissoes> {
  const papeis: ConfigPermissoes = {};
  for (const p of PAPEIS_EDITAVEIS) papeis[p] = normalizarPermissoes((bruto as Record<string, unknown> | null)?.[p]);
  await gravar<Arquivo>(CHAVE, { papeis, recursos: [...RECURSOS], atualizadoEm: new Date().toISOString(), atualizadoPor: por });
  return papeis;
}

export async function restaurarPermissoesPadrao(): Promise<void> {
  await apagar(CHAVE);
}
