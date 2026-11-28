// Criação do primeiro Admin pelo próprio site, protegida por um código secreto.
// Regras: só com PRIMEIRO_ACESSO_CODIGO definido; só enquanto não existir nenhuma conta;
// e uma única vez (fica travado para sempre ao ser usado). 5 códigos errados → 15 min de espera.
import { createHash, timingSafeEqual } from "node:crypto";
import { apagar, criar, gravar, ler } from "../dados/armazem.ts";
import { criarUsuario, existeAlgumUsuario, type Usuario } from "../dados/usuarios.ts";
import { BLOQUEIO_MS, MAX_TENTATIVAS } from "./login.ts";

const TRAVA = "config/primeiro-acesso";
const TENTATIVAS = "login-tentativas/__primeiro-acesso";

export type SituacaoPrimeiroAcesso = "disponivel" | "desligado" | "encerrado";

export async function situacaoPrimeiroAcesso(): Promise<SituacaoPrimeiroAcesso> {
  if ((process.env.PRIMEIRO_ACESSO_CODIGO ?? "").length < 12) return "desligado";
  if ((await ler(TRAVA)) || (await existeAlgumUsuario())) return "encerrado";
  return "disponivel";
}

const resumo = (s: string) => createHash("sha256").update(s).digest();
function codigoConfere(digitado: string): boolean {
  const certo = process.env.PRIMEIRO_ACESSO_CODIGO ?? "";
  return certo.length >= 12 && timingSafeEqual(resumo(digitado.trim()), resumo(certo));
}

export async function usarPrimeiroAcesso(
  codigo: string,
  dados: { nome: string; usuario?: string; senha: string },
  agora = Date.now(),
): Promise<Usuario> {
  if ((await situacaoPrimeiroAcesso()) !== "disponivel") throw new Error("O primeiro acesso não está disponível.");

  const t = (await ler<{ falhas: number; ultima: number }>(TENTATIVAS))?.dados;
  if (t && t.falhas >= MAX_TENTATIVAS && agora - t.ultima < BLOQUEIO_MS)
    throw new Error("Muitas tentativas erradas. Aguarde 15 minutos.");
  if (!codigoConfere(codigo)) {
    const falhas = t && agora - t.ultima < BLOQUEIO_MS ? t.falhas + 1 : 1;
    await gravar(TENTATIVAS, { falhas, ultima: agora });
    throw new Error("Código de primeiro acesso incorreto.");
  }

  // Trava antes de criar: se duas pessoas tentarem juntas, só uma passa.
  if (!(await criar(TRAVA, { usadoEm: new Date(agora).toISOString() })))
    throw new Error("O primeiro acesso já foi usado.");
  try {
    const u = await criarUsuario({ ...dados, papel: "admin" });
    await apagar(TENTATIVAS);
    return u;
  } catch (e) {
    await apagar(TRAVA); // dados inválidos (ex.: senha curta): libera para tentar de novo
    throw e;
  }
}
