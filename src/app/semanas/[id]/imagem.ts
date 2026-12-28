// Desenha a escala da semana em PNG 1080×1350 (retrato), fundo branco com vermelho, para o WhatsApp.
// Roda no navegador (canvas). Conteúdo grande → duas colunas → letras menores, até caber.
import type { Semana } from "@/lib/escala/sorteio.ts";
import { periodo, rotuloLongo } from "@/lib/escala/datas.ts";

export const LARGURA = 1080;
export const ALTURA = 1350;
const M = 80; // margem lateral
const VERMELHO = "#CC0000";
const PRETO = "#111111";
const CINZA = "#5A5A5A";

type Linha = { rotulo: string; nome: string | null };
// dia: nos eventos, o primeiro bloco de cada dia leva o rótulo do dia ("SEXTA, 11/12").
type Bloco = { titulo: string; dia?: string; turnos: { turno: string; vagas: Linha[] }[] };

/** Agrupa cultos seguidos com o mesmo título (igual ao texto do WhatsApp); eventos separam por dia. */
function blocos(semana: Semana, nome: (id: string) => string | undefined): Bloco[] {
  const evento = semana.tipo === "evento";
  const r: Bloco[] = [];
  let ultimaData: string | undefined;
  for (const c of semana.cultos) {
    const linhas = c.vagas.map((v) => ({ rotulo: v.rotulo, nome: v.pessoaId ? `${nome(v.pessoaId) ?? "—"}${v.aprendizId ? ` + ${(nome(v.aprendizId) ?? "—").split(" ")[0]}` : ""}` : null }));
    const novoDia = evento && !!c.data && c.data !== ultimaData;
    if (novoDia) ultimaData = c.data;
    const ultimo = r[r.length - 1];
    if (!novoDia && ultimo && ultimo.titulo === c.titulo) ultimo.turnos.push({ turno: c.turno, vagas: linhas });
    else r.push({ titulo: c.titulo, ...(novoDia ? { dia: rotuloLongo(c.data!).toUpperCase() } : {}), turnos: [{ turno: c.turno, vagas: linhas }] });
  }
  return r;
}

const tam = (s: number) => ({
  titulo: 38 * s,
  turno: 27 * s,
  vaga: 33 * s,
  linha: 48 * s,
  respiro: 12 * s,
  entreBlocos: 30 * s,
});

const ALTURA_LINHA_TITULO = 1.15;

function alturaBloco(b: Bloco, s: number, linhasTitulo: number): number {
  const t = tam(s);
  let h = (b.dia ? t.turno * 1.9 : 0) + linhasTitulo * t.titulo * ALTURA_LINHA_TITULO + t.respiro;
  for (const tu of b.turnos) {
    if (tu.turno) h += t.turno + t.respiro;
    h += tu.vagas.length * t.linha + t.respiro;
  }
  return h + t.entreBlocos;
}

/**
 * Divide os blocos em 2 colunas, mantendo a ordem, com a coluna mais alta o menor possível.
 * pode(i): se a 2ª coluna pode começar no bloco i (nos eventos, só no início de um dia, para
 * nenhuma coluna começar sem dizer de que dia é). Sem nenhum corte permitido, aceita qualquer um.
 */
function duasColunas(hs: number[], pode: (i: number) => boolean = () => true): [number, number] {
  const algumPermitido = hs.some((_, i) => i > 0 && pode(i));
  let melhor = hs.length;
  let menor = Infinity;
  for (let corte = 1; corte < hs.length; corte++) {
    if (algumPermitido && !pode(corte)) continue;
    const a = hs.slice(0, corte).reduce((x, y) => x + y, 0);
    const b = hs.slice(corte).reduce((x, y) => x + y, 0);
    if (Math.max(a, b) < menor) {
      menor = Math.max(a, b);
      melhor = corte;
    }
  }
  return [melhor, menor];
}

function quebrar(ctx: CanvasRenderingContext2D, texto: string, largura: number, maxLinhas: number): string[] {
  const palavras = texto.split(/\s+/).filter(Boolean);
  const linhas: string[] = [];
  let atual = "";
  for (const p of palavras) {
    const teste = atual ? `${atual} ${p}` : p;
    if (ctx.measureText(teste).width > largura && atual) {
      linhas.push(atual);
      atual = p;
    } else atual = teste;
  }
  if (atual) linhas.push(atual);
  if (linhas.length > maxLinhas) {
    linhas.length = maxLinhas;
    linhas[maxLinhas - 1] = cortar(ctx, linhas[maxLinhas - 1] + "…", largura);
  }
  return linhas;
}

function cortar(ctx: CanvasRenderingContext2D, texto: string, largura: number): string {
  if (ctx.measureText(texto).width <= largura) return texto;
  let t = texto;
  while (t.length > 1 && ctx.measureText(t + "…").width > largura) t = t.slice(0, -1);
  return t.trimEnd() + "…";
}

export async function desenharEscala(
  canvas: HTMLCanvasElement,
  semana: Semana,
  nome: (id: string) => string | undefined,
): Promise<void> {
  const fonte = getComputedStyle(document.body).fontFamily;
  // allSettled: sem Arial no aparelho, a fonte reserva do Next falha ao carregar; a Montserrat basta.
  await Promise.allSettled(["500", "600", "700", "800"].map((p) => document.fonts.load(`${p} 32px ${fonte}`)));
  const logo = new Image();
  logo.src = "/marca/logo-tema-claro.png";
  await logo.decode();

  canvas.width = LARGURA;
  canvas.height = ALTURA;
  const ctx = canvas.getContext("2d")!;
  const f = (peso: number, px: number, italico = false) => `${italico ? "italic " : ""}${peso} ${px}px ${fonte}`;
  ctx.textBaseline = "top";

  // Fundo e faixas
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, LARGURA, ALTURA);
  ctx.fillStyle = VERMELHO;
  ctx.fillRect(0, 0, LARGURA, 14);
  ctx.fillRect(0, ALTURA - 8, LARGURA, 8);

  // Cabeçalho
  let y = 54;
  const logoH = 112;
  ctx.drawImage(logo, M - 8, y, (logo.width / logo.height) * logoH, logoH);
  y += logoH + 34;

  ctx.fillStyle = PRETO;
  ctx.font = f(800, 58);
  ctx.fillText(cortar(ctx, semana.titulo.toUpperCase(), LARGURA - 2 * M), M, y);
  y += 70;
  if (semana.tipo === "evento" && semana.inicio) {
    ctx.fillStyle = PRETO;
    ctx.font = f(700, 30);
    ctx.fillText(periodo(semana.inicio, semana.fim), M, y);
    y += 42;
  }
  if (semana.referencia.trim()) {
    ctx.fillStyle = VERMELHO;
    ctx.font = f(700, 30);
    ctx.fillText(cortar(ctx, semana.referencia.trim(), LARGURA - 2 * M), M, y);
    y += 42;
  }
  if (semana.versiculo.trim()) {
    ctx.fillStyle = CINZA;
    ctx.font = f(500, 27, true);
    for (const l of quebrar(ctx, `“${semana.versiculo.trim()}”`, LARGURA - 2 * M, 3)) {
      ctx.fillText(l, M, y);
      y += 36;
    }
  }
  y += 14;
  ctx.fillStyle = VERMELHO;
  ctx.fillRect(M, y, 110, 6);
  y += 40;

  // Corpo: para 1 e 2 colunas, acha o maior tamanho de letra que cabe e escolhe o melhor.
  const rodapeY = ALTURA - 70;
  const disponivel = rodapeY - 24 - y;
  const bs = blocos(semana, nome);
  const gap = 48;
  const larguraDe = (colunas: number) => (colunas === 1 ? LARGURA - 2 * M : (LARGURA - 2 * M - gap) / 2);
  const titulosDe = (s: number, largura: number) => {
    ctx.font = f(800, tam(s).titulo);
    return bs.map((b) => quebrar(ctx, b.titulo, largura - 22, 2));
  };
  const medir = (s: number, colunas: number) => {
    const largura = larguraDe(colunas);
    const titulos = titulosDe(s, largura);
    const hs = bs.map((b, i) => alturaBloco(b, s, titulos[i].length));
    if (colunas === 1) return { cabe: hs.reduce((a, b) => a + b, 0) <= disponivel, corte: bs.length };
    const [corte, alto] = duasColunas(hs, (i) => semana.tipo !== "evento" || !!bs[i].dia);
    return { cabe: alto <= disponivel, corte };
  };
  const maiorEscala = (colunas: number) => {
    for (let s = 1.3; s >= 0.5; s -= 0.02) if (medir(s, colunas).cabe) return s;
    return 0.5;
  };
  const s1 = maiorEscala(1);
  const s2 = bs.length > 1 ? maiorEscala(2) : 0;
  // Uma coluna é mais fácil de ler: fica com ela se a letra não ficar pequena demais.
  const colunas = s1 >= 0.82 || s1 >= s2 ? 1 : 2;
  const s = colunas === 1 ? s1 : s2;
  const { corte } = medir(s, colunas);
  const larguraCol = larguraDe(colunas);
  const titulos = titulosDe(s, larguraCol);
  const t = tam(s);

  // Coluna do emoji com a largura real do rótulo mais largo.
  ctx.font = f(600, t.vaga);
  const larguraRotulo = Math.min(
    150 * s,
    Math.max(48 * s, ...semana.cultos.flatMap((c) => c.vagas.map((v) => ctx.measureText(v.rotulo).width))) + 22 * s,
  );

  const inicioY = y;
  bs.forEach((b, i) => {
    const col = colunas === 2 && i >= corte ? 1 : 0;
    if (col === 1 && i === corte) y = inicioY;
    const x = M + col * (larguraCol + gap);

    // Eventos: faixa vermelha com o dia ("SEXTA, 11/12") antes do primeiro culto do dia.
    if (b.dia) {
      const alt = t.turno * 1.35;
      ctx.font = f(800, t.turno * 0.85);
      const larg = ctx.measureText(b.dia).width + 28 * s;
      ctx.fillStyle = VERMELHO;
      ctx.beginPath();
      ctx.roundRect(x, y, Math.min(larg, larguraCol), alt, alt / 2);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(cortar(ctx, b.dia, larguraCol - 28 * s), x + 14 * s, y + (alt - t.turno * 0.85) / 2);
      y += t.turno * 1.9;
    }

    const linhasTitulo = titulos[i];
    const alturaTitulo = linhasTitulo.length * t.titulo * ALTURA_LINHA_TITULO;
    ctx.fillStyle = VERMELHO;
    ctx.fillRect(x, y + t.titulo * 0.1, 7 * Math.max(s, 0.7), alturaTitulo - t.titulo * 0.25);
    ctx.fillStyle = PRETO;
    ctx.font = f(800, t.titulo);
    linhasTitulo.forEach((l, k) => ctx.fillText(l, x + 20, y + k * t.titulo * ALTURA_LINHA_TITULO));
    y += alturaTitulo + t.respiro;

    for (const tu of b.turnos) {
      if (tu.turno) {
        ctx.fillStyle = VERMELHO;
        ctx.font = f(700, t.turno);
        ctx.fillText(cortar(ctx, tu.turno, larguraCol - 22), x + 20, y);
        y += t.turno + t.respiro;
      }
      for (const v of tu.vagas) {
        ctx.font = f(600, t.vaga);
        ctx.fillStyle = PRETO;
        ctx.fillText(cortar(ctx, v.rotulo, larguraRotulo - 12 * s), x + 20, y + (t.linha - t.vaga) / 2);
        ctx.font = f(700, t.vaga);
        ctx.fillStyle = v.nome ? PRETO : "#9A9A9A";
        ctx.fillText(cortar(ctx, v.nome ?? "—", larguraCol - 20 - larguraRotulo), x + 20 + larguraRotulo, y + (t.linha - t.vaga) / 2);
        y += t.linha;
      }
      y += t.respiro;
    }
    y += t.entreBlocos;
  });

  // Rodapé
  ctx.fillStyle = CINZA;
  ctx.font = f(600, 22);
  ctx.fillText("Ministério de Mídia · IBN Teresina", M, rodapeY);
}
