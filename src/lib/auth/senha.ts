// Senhas guardadas só como hash scrypt (função do próprio Node, feita para senhas):
// "scrypt$N$r$p$sal$hash". Nunca guardamos nem registramos a senha em si.
import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

const N = 2 ** 15;
const R = 8;
const P = 1;
const TAMANHO = 64;
export const SENHA_MINIMA = 8;

function derivar(senha: string, sal: Buffer, opts: ScryptOptions): Promise<Buffer> {
  return new Promise((ok, erro) =>
    scrypt(senha.normalize("NFKC"), sal, TAMANHO, { ...opts, maxmem: 128 * opts.N! * opts.r! * 2 }, (e, chave) =>
      e ? erro(e) : ok(chave),
    ),
  );
}

export async function gerarHash(senha: string): Promise<string> {
  if (senha.length < SENHA_MINIMA) throw new Error(`A senha precisa ter pelo menos ${SENHA_MINIMA} caracteres`);
  const sal = randomBytes(16);
  const chave = await derivar(senha, sal, { N, r: R, p: P });
  return ["scrypt", N, R, P, sal.toString("base64url"), chave.toString("base64url")].join("$");
}

export async function conferirSenha(senha: string, hash: string): Promise<boolean> {
  const [alg, n, r, p, sal, chave] = hash.split("$");
  if (alg !== "scrypt" || !sal || !chave) return false;
  const esperado = Buffer.from(chave, "base64url");
  const obtido = await derivar(senha, Buffer.from(sal, "base64url"), { N: +n, r: +r, p: +p });
  return obtido.length === esperado.length && timingSafeEqual(obtido, esperado);
}

/** Hash de uma senha qualquer, para gastar o mesmo tempo quando o usuário não existe. */
let hashFalso: Promise<string> | null = null;
export const hashParaUsuarioInexistente = () => (hashFalso ??= gerarHash(randomBytes(12).toString("hex")));
