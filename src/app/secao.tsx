// Blocos de apresentação usados em todas as telas: seção com título ao lado e aviso no topo.
import { Icone } from "./icones";

/**
 * Seção da página. No computador o título fica numa coluna à esquerda e o conteúdo à direita;
 * com `larga`, o título vai em cima (para conteúdo que precisa da largura toda).
 */
export function Secao({
  titulo,
  apoio,
  acao,
  larga,
  id,
  children,
}: {
  titulo: React.ReactNode;
  apoio?: React.ReactNode;
  acao?: React.ReactNode;
  larga?: boolean;
  id?: string;
  children?: React.ReactNode;
}) {
  return (
    <section id={id} className={`secao ${id ? "scroll-mt-20" : ""} ${larga ? "" : "secao-lado"}`}>
      <div className={larga ? "flex flex-wrap items-end justify-between gap-x-8 gap-y-4" : "flex flex-col items-start gap-4"}>
        <div className="flex max-w-2xl flex-col gap-1.5">
          <h2 className="titulo-secao">{titulo}</h2>
          {apoio && <p className="apoio">{apoio}</p>}
        </div>
        {acao}
      </div>
      {children && <div className="min-w-0">{children}</div>}
    </section>
  );
}

/** Resposta do sistema (deu certo ou deu errado). Acompanha a rolagem, logo abaixo do topo. */
export function Alerta({ texto, erro, aoFechar, children }: { texto: string; erro?: boolean; aoFechar?: () => void; children?: React.ReactNode }) {
  return (
    <div
      role="alert"
      className={`sticky top-20 z-10 mb-6 flex items-center justify-between gap-4 rounded-md border bg-fundo py-2 pr-2 pl-4 text-[0.9375rem] font-semibold ${erro ? "border-marca text-marca" : "border-texto"}`}
    >
      <span className="py-1.5">{texto}</span>
      {children}
      {aoFechar && (
        <button type="button" className="botao-icone" onClick={aoFechar} aria-label="Fechar aviso">
          <Icone nome="fechar" />
        </button>
      )}
    </div>
  );
}

export function SeloEvento() {
  return <span className="mr-2 text-sm font-semibold text-suave">Evento</span>;
}
