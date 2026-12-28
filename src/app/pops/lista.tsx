"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import type { Pop } from "@/lib/dados/pops.ts";
import { lerNomeArquivo, nomeTipo, TAMANHO_MAXIMO, tamanhoLegivel } from "@/lib/pops.ts";
import { Alerta, Secao } from "../secao";
import { apagarPop, publicarPop } from "./actions";

const data = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Fortaleza" });

export function ListaPops({ inicial, publica, remove }: { inicial: Pop[]; publica: boolean; remove: boolean }) {
  const [pops, setPops] = useState(inicial);
  const [aberto, setAberto] = useState<string | null>(null); // "novo" ou o id em edição
  const [aviso, setAviso] = useState<{ texto: string; erro?: boolean } | null>(null);
  const [pendente, iniciar] = useTransition();

  function executar(acao: () => ReturnType<typeof publicarPop>, feito: string) {
    iniciar(async () => {
      try {
        const r = await acao();
        if (!r.ok) return setAviso({ texto: r.erro, erro: true });
        setPops(r.pops);
        setAberto(null);
        setAviso({ texto: feito });
      } catch {
        setAviso({ texto: "Não consegui enviar. Confira a internet e tente de novo.", erro: true });
      }
    });
  }

  return (
    <div className={pendente ? "cursor-progress" : ""}>
      {aviso && <Alerta texto={aviso.texto} erro={aviso.erro} aoFechar={() => setAviso(null)} />}

      {publica && aberto !== "novo" && (
        <button className="botao mb-10" onClick={() => setAberto("novo")}>
          + Novo POP
        </button>
      )}
      {publica && aberto === "novo" && (
        <Secao titulo="Novo POP" apoio="Em PDF, todos leem aqui mesmo no portal. PowerPoint também serve, mas a pessoa precisa baixar.">
          <Formulario pendente={pendente} aoFechar={() => setAberto(null)} aoEnviar={(f) => executar(() => publicarPop(f), "POP publicado.")} />
        </Secao>
      )}

      <section className="border-t border-borda" aria-label="POPs publicados">
        {pops.length === 0 ? (
          <p className="apoio py-10">Nenhum POP publicado ainda.</p>
        ) : (
          <ul className="lista">
            {pops.map((p) => (
              <li key={p.id} className="flex flex-col gap-6 py-7">
                <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-4">
                  <div className="flex min-w-0 max-w-2xl flex-col gap-1.5">
                    {p.codigo && <p className="text-sm font-semibold text-suave">{p.codigo}</p>}
                    <h2 className="titulo-secao break-words">{p.titulo}</h2>
                    {p.descricao && <p className="break-words">{p.descricao}</p>}
                    <p className="apoio">
                      {[p.versao && `Versão ${p.versao}`, `atualizado em ${data(p.atualizadoEm)}`, `${nomeTipo[p.tipo]}, ${tamanhoLegivel(p.tamanho)}`].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                    {p.tipo === "pdf" ? (
                      <Link href={`/pops/${p.id}`} className="botao-secundario" aria-label={`Ler ${p.titulo}`}>
                        Ler
                      </Link>
                    ) : (
                      <a href={`/pops/${p.id}/arquivo`} className="botao-secundario" aria-label={`Baixar ${p.titulo}`}>
                        Baixar
                      </a>
                    )}
                    {publica && aberto !== p.id && (
                      <button className="botao-texto" disabled={pendente} onClick={() => setAberto(p.id)} aria-label={`Atualizar ${p.titulo}`}>
                        Atualizar
                      </button>
                    )}
                    {remove && (
                      <button
                        className="botao-texto"
                        disabled={pendente}
                        aria-label={`Remover ${p.titulo}`}
                        onClick={() => confirm(`Remover "${p.titulo}"? O arquivo sai do portal e não dá para desfazer.`) && executar(() => apagarPop(p.id), "POP removido.")}
                      >
                        Remover
                      </button>
                    )}
                  </div>
                </div>
                {publica && aberto === p.id && (
                  <Formulario pop={p} pendente={pendente} aoFechar={() => setAberto(null)} aoEnviar={(f) => executar(() => publicarPop(f), "POP atualizado. Todos já veem a versão nova.")} />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Formulario({ pop, pendente, aoFechar, aoEnviar }: { pop?: Pop; pendente: boolean; aoFechar: () => void; aoEnviar: (f: FormData) => void }) {
  const [ficha, setFicha] = useState({ codigo: pop?.codigo ?? "", titulo: pop?.titulo ?? "", versao: pop?.versao ?? "", descricao: pop?.descricao ?? "" });
  const [erro, setErro] = useState("");
  const campo = (nome: keyof typeof ficha) => ({
    name: nome,
    value: ficha[nome],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setFicha((f) => ({ ...f, [nome]: e.target.value })),
    className: "campo",
  });

  function escolher(arquivo?: File) {
    if (!arquivo) return setErro("");
    if (!/\.(pdf|pptx)$/i.test(arquivo.name)) return setErro("Envie um arquivo em PDF ou PowerPoint (.pptx).");
    if (arquivo.size > TAMANHO_MAXIMO) return setErro(`O arquivo tem ${tamanhoLegivel(arquivo.size)} e o limite é 4 MB. Salve em PDF ou diminua as imagens.`);
    setErro("");
    // Preenche pelo nome do arquivo sem apagar o título já escrito; o código e a versão do nome valem mais.
    const lido = lerNomeArquivo(arquivo.name);
    setFicha((f) => ({ ...f, codigo: lido.codigo || f.codigo, titulo: f.titulo || lido.titulo, versao: lido.versao || f.versao }));
  }

  return (
    <form
      className="flex max-w-2xl flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (!erro) aoEnviar(new FormData(e.currentTarget));
      }}
    >
      {pop && <input type="hidden" name="id" value={pop.id} />}
      <label className="rotulo">
        <span>{pop ? <>Arquivo novo <span className="font-normal text-suave">(opcional; troca o atual)</span></> : "Arquivo"}</span>
        <input
          type="file"
          name="arquivo"
          accept=".pdf,.pptx"
          required={!pop}
          onChange={(e) => escolher(e.target.files?.[0])}
          className="campo w-full file:mr-4 file:cursor-pointer file:border-0 file:bg-transparent file:font-semibold file:underline file:underline-offset-4"
        />
        <span className="text-sm font-normal text-suave">PDF ou PowerPoint, até 4 MB.</span>
      </label>
      {erro && (
        <p role="alert" className="text-sm font-semibold text-marca">
          {erro}
        </p>
      )}
      <label className="rotulo">
        Título
        <input {...campo("titulo")} required maxLength={120} placeholder="Uso do portal de escalas" />
      </label>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <label className="rotulo">
          <span>Código <span className="font-normal text-suave">(opcional)</span></span>
          <input {...campo("codigo")} maxLength={30} placeholder="POP-MID-001" />
        </label>
        <label className="rotulo">
          <span>Versão <span className="font-normal text-suave">(opcional)</span></span>
          <input {...campo("versao")} maxLength={12} placeholder="1.0" />
        </label>
      </div>
      <label className="rotulo">
        <span>Para que serve <span className="font-normal text-suave">(opcional)</span></span>
        <textarea {...campo("descricao")} rows={2} maxLength={300} />
      </label>
      <div className="flex flex-wrap gap-3">
        <button type="submit" className="botao" disabled={pendente || !!erro}>
          {pendente ? "Enviando…" : pop ? "Salvar" : "Publicar"}
        </button>
        <button type="button" className="botao-secundario" disabled={pendente} onClick={aoFechar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
