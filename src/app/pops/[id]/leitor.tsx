"use client";
// Leitor de PDF com pdf.js. O navegador do celular não mostra PDF dentro da página (o Chrome do
// Android baixa o arquivo), então cada página é desenhada aqui. Só as páginas perto da tela ficam
// desenhadas, para não pesar na memória do aparelho.
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { useEffect, useRef, useState } from "react";

const ZOOMS = [1, 1.5, 2, 3];
const MAX_PIXELS = 12_000_000; // acima de ~16 milhões o Safari do iPhone deixa a página em branco

export function LeitorPdf({ arquivo, titulo }: { arquivo: string; titulo: string }) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [proporcao, setProporcao] = useState(16 / 9);
  const [erro, setErro] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const [zoom, setZoom] = useState(0);
  const [atual, setAtual] = useState(1);
  const area = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let vivo = true;
    let fechar = () => {};
    (async () => {
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
      if (!vivo) return;
      const tarefa = pdfjs.getDocument({ url: arquivo });
      fechar = () => void tarefa.destroy();
      const aberto = await tarefa.promise;
      const v = (await aberto.getPage(1)).getViewport({ scale: 1 });
      if (!vivo) return;
      setProporcao(v.width / v.height);
      setDoc(aberto);
    })().catch(() => vivo && setErro(true));
    return () => {
      vivo = false;
      fechar();
    };
  }, [arquivo, tentativa]);

  // Página atual: a que está logo abaixo do topo. No fim da rolagem é a última, que no celular nem chega lá em cima.
  useEffect(() => {
    if (!doc) return;
    let quadro = 0;
    const medir = () => {
      quadro = 0;
      let n = 1;
      for (const el of area.current?.querySelectorAll<HTMLElement>("[data-pagina]") ?? [])
        if (el.getBoundingClientRect().top <= 160) n = Number(el.dataset.pagina);
      const fim = document.documentElement;
      setAtual(scrollY > 0 && scrollY + innerHeight >= fim.scrollHeight - 2 ? doc.numPages : n);
    };
    const rolou = () => {
      quadro ||= requestAnimationFrame(medir);
    };
    addEventListener("scroll", rolou, { passive: true });
    return () => {
      removeEventListener("scroll", rolou);
      cancelAnimationFrame(quadro);
    };
  }, [doc]);

  const irPara = (n: number) => area.current?.querySelector(`[data-pagina="${n}"]`)?.scrollIntoView({ block: "start" });

  function mudarZoom(novo: number) {
    const pagina = atual;
    setZoom(novo);
    requestAnimationFrame(() => requestAnimationFrame(() => irPara(pagina))); // continua na mesma página
  }

  if (erro)
    return (
      <div role="alert" className="flex flex-col items-start gap-4 border-t border-borda py-10">
        <p>Não consegui abrir o POP aqui. Confira a internet e tente de novo, ou baixe o arquivo.</p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className="botao"
            onClick={() => {
              setErro(false);
              setTentativa((t) => t + 1);
            }}
          >
            Tentar de novo
          </button>
          <a href={`${arquivo}?baixar=1`} className="botao-secundario">
            Baixar PDF
          </a>
        </div>
      </div>
    );

  return (
    <section aria-label={`Leitura: ${titulo}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-borda py-3">
        <p className="apoio">{doc ? `${doc.numPages} páginas` : "Abrindo o POP…"}</p>
        <a href={`${arquivo}?baixar=1`} className="botao-texto">
          Baixar PDF
        </a>
      </div>
      <div ref={area} className="overflow-x-auto">
        <div className="flex flex-col gap-3" style={{ width: `${ZOOMS[zoom] * 100}%` }}>
          {doc
            ? Array.from({ length: doc.numPages }, (_, i) => <Pagina key={i} doc={doc} n={i + 1} proporcao={proporcao} />)
            : <div className="border border-borda bg-superficie" style={{ aspectRatio: proporcao }} />}
        </div>
      </div>
      {doc && (
        <div role="toolbar" aria-label="Controles da leitura" className="sticky bottom-4 z-10 mx-auto mt-4 flex w-fit items-center rounded-md border border-contorno bg-fundo px-1">
          <button type="button" className="botao-icone" disabled={atual === 1} onClick={() => irPara(atual - 1)} aria-label="Página anterior">
            ↑
          </button>
          <span className="min-w-16 text-center text-sm font-semibold tabular-nums" aria-live="polite">
            {atual} de {doc.numPages}
          </span>
          <button type="button" className="botao-icone" disabled={atual === doc.numPages} onClick={() => irPara(atual + 1)} aria-label="Próxima página">
            ↓
          </button>
          <span className="mx-1 h-6 border-l border-borda" aria-hidden="true" />
          <button type="button" className="botao-icone" disabled={zoom === 0} onClick={() => mudarZoom(zoom - 1)} aria-label="Diminuir">
            −
          </button>
          <button type="button" className="botao-icone" disabled={zoom === ZOOMS.length - 1} onClick={() => mudarZoom(zoom + 1)} aria-label="Aumentar">
            +
          </button>
        </div>
      )}
    </section>
  );
}

function Pagina({ doc, n, proporcao }: { doc: PDFDocumentProxy; n: number; proporcao: number }) {
  const caixa = useRef<HTMLDivElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const [perto, setPerto] = useState(false);
  const [largura, setLargura] = useState(0);
  const [forma, setForma] = useState(proporcao);
  const [texto, setTexto] = useState("");
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    const el = caixa.current!;
    const visao = new IntersectionObserver(([e]) => setPerto(e.isIntersecting), { rootMargin: "100% 0px" });
    const tamanho = new ResizeObserver(([e]) => setLargura(Math.round(e.contentRect.width)));
    visao.observe(el);
    tamanho.observe(el);
    return () => {
      visao.disconnect();
      tamanho.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!perto || !largura) return;
    const canvas = tela.current!;
    let vivo = true;
    let tarefa: RenderTask | undefined;
    (async () => {
      const pagina = await doc.getPage(n);
      if (!vivo) return;
      const base = pagina.getViewport({ scale: 1 });
      setForma(base.width / base.height);
      // Pelo menos 2x, para continuar nítido quando a pessoa amplia com os dedos.
      const altura = (largura * base.height) / base.width;
      const densidade = Math.min(Math.max(devicePixelRatio, 2), Math.sqrt(MAX_PIXELS / (largura * altura)));
      const viewport = pagina.getViewport({ scale: (largura / base.width) * densidade });
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      tarefa = pagina.render({ canvas, viewport });
      await tarefa.promise;
      const conteudo = await pagina.getTextContent();
      if (!vivo) return;
      setFalhou(false);
      setTexto(conteudo.items.map((t) => ("str" in t ? t.str + (t.hasEOL ? "\n" : "") : "")).join(" "));
    })().catch(() => vivo && setFalhou(true)); // cancelar ao sair da tela também cai aqui, já com vivo = false
    return () => {
      vivo = false;
      tarefa?.cancel();
      canvas.width = canvas.height = 0; // devolve a memória
    };
  }, [doc, n, perto, largura]);

  return (
    <div ref={caixa} data-pagina={n} className="relative scroll-mt-32 border border-borda bg-white sm:scroll-mt-20" style={{ aspectRatio: forma }}>
      <canvas ref={tela} className="absolute inset-0 size-full" aria-hidden="true" />
      {falhou && <p className="absolute inset-0 grid place-items-center p-4 text-center text-sm text-black">Não consegui mostrar a página {n}. Baixe o PDF para ver.</p>}
      {/* O desenho não é lido por leitores de tela: o texto da página vai aqui. */}
      <p className="sr-only">{`Página ${n}. ${texto}`}</p>
    </div>
  );
}
