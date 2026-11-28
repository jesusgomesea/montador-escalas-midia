// Sessão em cookie assinado (HMAC-SHA256): "dados.assinatura".
// O cookie diz quem é e até quando vale; a cada requisição o servidor ainda confere no
// armazém se a conta existe, está ativa e se a "versão de sessão" bate. Trocar a senha ou
// bloquear a conta aumenta essa versão e derruba todas as sessões abertas dela.
import { createHmac, timingSafeEqual } from "node:crypto";

export const COOKIE_SESSAO = "sessao";
export const DURACAO_SESSAO_S = 14 * 24 * 60 * 60; // 14 dias

export type DadosSessao = { u: string; v: number; exp: number }; // usuário, versão, expira (s)

function segredo(): string {
  const s = process.env.SESSAO_SECRET;
  if (!s || s.length < 32) throw new Error("Defina SESSAO_SECRET (32+ caracteres) no .env");
  return s;
}

const assinar = (dados: string) => createHmac("sha256", segredo()).update(dados).digest("base64url");

export function criarToken(usuario: string, versao: number, agora = Date.now()): string {
  const dados: DadosSessao = { u: usuario, v: versao, exp: Math.floor(agora / 1000) + DURACAO_SESSAO_S };
  const corpo = Buffer.from(JSON.stringify(dados)).toString("base64url");
  return `${corpo}.${assinar(corpo)}`;
}

export function lerToken(token: string | undefined, agora = Date.now()): DadosSessao | null {
  if (!token) return null;
  const [corpo, assinatura] = token.split(".");
  if (!corpo || !assinatura) return null;
  const a = Buffer.from(assinatura);
  const b = Buffer.from(assinar(corpo));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const d = JSON.parse(Buffer.from(corpo, "base64url").toString()) as DadosSessao;
    if (typeof d.u !== "string" || typeof d.v !== "number" || d.exp * 1000 < agora) return null;
    return d;
  } catch {
    return null;
  }
}
