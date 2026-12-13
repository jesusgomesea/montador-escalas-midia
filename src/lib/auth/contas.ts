// Regras de gestão de contas que evitam o portal ficar sem administrador.
import type { Papel } from "./permissoes.ts";

type Conta = { usuario: string; papel: Papel; ativo: boolean };
export type MudancaConta = { papel?: Papel; ativo?: boolean; senha?: string; nome?: string };

/**
 * Devolve o motivo de recusa, ou null se a mudança é permitida.
 * - Ninguém bloqueia nem rebaixa a si mesmo (evita se trancar para fora sem querer).
 * - O último Admin ativo não pode ser bloqueado nem rebaixado.
 * - Quem não é Admin não mexe em contas de Admin, não dá o papel de Admin e não muda o próprio papel.
 */
export function motivoRecusa(contas: Conta[], quem: string, alvo: string, m: MudancaConta, quemEhAdmin = true): string | null {
  const conta = contas.find((c) => c.usuario === alvo);
  if (!conta) return "Conta não encontrada.";
  // Quem gerencia contas sem ser Admin (permissão dada pelo Admin) nunca chega a Admin.
  if (!quemEhAdmin) {
    if (conta.papel === "admin") return "Só um Admin mexe em contas de Admin.";
    if (m.papel === "admin") return "Só um Admin pode dar o papel de Admin.";
    if (m.papel !== undefined && alvo === quem) return "Você não pode mudar o seu próprio papel.";
  }
  const bloqueia = m.ativo === false && conta.ativo;
  const rebaixa = m.papel !== undefined && m.papel !== "admin" && conta.papel === "admin";
  if (!bloqueia && !rebaixa) return null;
  if (alvo === quem) return bloqueia ? "Você não pode bloquear a sua própria conta." : "Você não pode tirar o seu próprio papel de Admin.";
  const outrosAdminsAtivos = contas.filter((c) => c.usuario !== alvo && c.papel === "admin" && c.ativo).length;
  if (conta.papel === "admin" && conta.ativo && outrosAdminsAtivos === 0)
    return "Esta é a única conta de Admin ativa. Crie ou ative outro Admin antes.";
  return null;
}
