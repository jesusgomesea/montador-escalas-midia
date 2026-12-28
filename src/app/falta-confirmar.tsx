"use client";
// Painel do líder: quem ainda não confirmou que viu a escala, com o lembrete pronto por pessoa.
import Link from "next/link";
import { Icone } from "./icones";
import { Secao } from "./secao";

export type LinhaPendente = { id: string; nome: string; telefone?: string; vagas: { chave: string; semanaId: string; texto: string }[] };

export function FaltaConfirmar({ linhas }: { linhas: LinhaPendente[] }) {
  if (!linhas.length) return null;
  const lembrar = (l: LinhaPendente) => {
    const texto = `Oi, ${l.nome.split(" ")[0]}! Falta você confirmar que viu a escala de mídia:\n${l.vagas.map((v) => `- ${v.texto}`).join("\n")}\nConfirme no portal: ${location.origin}/minha-escala`;
    window.open(`https://wa.me/55${l.telefone}?text=${encodeURIComponent(texto)}`, "_blank", "noopener");
  };
  return (
    <Secao titulo="Falta confirmar" apoio={`${linhas.length} pessoa${linhas.length === 1 ? "" : "s"} ainda não ${linhas.length === 1 ? "confirmou" : "confirmaram"} que ${linhas.length === 1 ? "viu" : "viram"} a escala publicada.`}>
      <ul className="lista">
        {linhas.map((l) => (
          <li key={l.id} className="flex items-center justify-between gap-6 py-4 first:pt-0">
            <div className="min-w-0">
              <p className="titulo-item">{l.nome}</p>
              {l.vagas.map((v) => (
                <p key={v.chave} className="apoio">
                  <Link href={`/semanas/${v.semanaId}`} className="hover:underline">
                    {v.texto}
                  </Link>
                </p>
              ))}
            </div>
            {l.telefone ? (
              <button className="botao-secundario shrink-0" onClick={() => lembrar(l)} aria-label={`Lembrar ${l.nome} no WhatsApp`}>
                <Icone nome="celular" />
                Lembrar
              </button>
            ) : (
              <Link href="/voluntarios" className="botao-texto shrink-0" title="Cadastre o WhatsApp para poder lembrar">
                Sem telefone
              </Link>
            )}
          </li>
        ))}
      </ul>
    </Secao>
  );
}
