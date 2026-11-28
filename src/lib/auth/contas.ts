// Regras de gestão de contas que evitam o portal ficar sem administrador.
import type { Papel } from "./permissoes.ts";

type Conta = { usuario: string; papel: Papel; ativo: boolean };
export type MudancaConta = { papel?: Papel; ativo?: boolean; senha?: string; nome?: string };

/**
 * Devolve o motivo de recusa, ou null se a mudança é permitida.
 * - Ninguém bloqueia nem rebaixa a si mesmo (evita se trancar para fora sem querer).
 * - O último Admin ativo não pode ser bloqueado nem rebaixado.
 */
export function motivoRecusa(contas: Conta[], quem: string, alvo: string, m: MudancaConta): string | null {
  const conta = contas.find((c) => c.usuario === alvo);
  if (!conta) return "Conta não encontrada.";
  const bloqueia = m.ativo === false && conta.ativo;
  const rebaixa = m.papel !== undefined && m.papel !== "admin" && conta.papel === "admin";
  if (!bloqueia && !rebaixa) return null;
  if (alvo === quem) return bloqueia ? "Você não pode bloquear a sua própria conta." : "Você não pode tirar o seu próprio papel de Admin.";
  const outrosAdminsAtivos = contas.filter((c) => c.usuario !== alvo && c.papel === "admin" && c.ativo).length;
  if (conta.papel === "admin" && conta.ativo && outrosAdminsAtivos === 0)
    return "Esta é a única conta de Admin ativa. Crie ou ative outro Admin antes.";
  return null;
}
