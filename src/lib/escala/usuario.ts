// Gera o nome de usuário a partir do nome completo: "Claudio Ribeiro Silva" -> "claudio.silva".
// Se já existir: inicial do nome do meio ("claudio.r.silva"); depois número ("claudio.silva2").
// O admin vê a sugestão e pode editar antes de salvar.

const PARTICULAS = new Set(["de", "da", "do", "das", "dos", "e", "d"]);

export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // tira acentos
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .trim();
}

export function gerarUsuario(nomeCompleto: string, existentes: Iterable<string>): string {
  const partes = normalizar(nomeCompleto).split(/\s+/).filter((p) => p && !PARTICULAS.has(p));
  if (!partes.length) throw new Error("Informe o nome completo");

  const usados = new Set([...existentes].map((u) => u.toLowerCase()));
  const primeiro = partes[0];
  const ultimo = partes[partes.length - 1];
  const base = partes.length > 1 ? `${primeiro}.${ultimo}` : primeiro;

  const candidatos = [base];
  for (const meio of partes.slice(1, -1)) candidatos.push(`${primeiro}.${meio[0]}.${ultimo}`);
  for (const c of candidatos) if (!usados.has(c)) return c;

  let n = 2;
  while (usados.has(`${base}${n}`)) n++;
  return `${base}${n}`;
}

// O Better Auth exige e-mail em todo usuário. Como o login é só por usuário,
// guardamos um endereço interno que nunca recebe nada.
export const emailInterno = (usuario: string) => `${usuario}@usuarios.ibnt.local`;

// Mesmo formato aceito pelo gerador: letras/números separados por ponto, número opcional no fim.
export const usuarioValido = (u: string) => /^[a-z0-9]+(\.[a-z0-9]+)*$/.test(u) && u.length >= 3 && u.length <= 40;
