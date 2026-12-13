"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  acoes,
  nomeAcao,
  nomePapel,
  nomeRecurso,
  normalizarPermissoes,
  PAPEIS_EDITAVEIS,
  padrao,
  RECURSOS,
  SO_ADMIN,
  type ConfigPermissoes,
  type PapelEditavel,
  type Recurso,
} from "@/lib/auth/permissoes.ts";
import { restaurarPermissoes, salvarPermissoes } from "../actions";

const canonico = (c: ConfigPermissoes) => JSON.stringify(PAPEIS_EDITAVEIS.map((p) => normalizarPermissoes(c[p])));
const tem = (c: ConfigPermissoes, papel: PapelEditavel, r: Recurso, a: string) => !!(c[papel]?.[r] as readonly string[] | undefined)?.includes(a);

export function TabelaPermissoes({ inicial, ajustado }: { inicial: ConfigPermissoes; ajustado: boolean }) {
  const router = useRouter();
  const [config, setConfig] = useState(inicial);
  const [base, setBase] = useState(inicial);
  const [salvo, setSalvo] = useState(canonico(inicial));
  const [aviso, setAviso] = useState<{ texto: string; erro?: boolean } | null>(null);
  const [pendente, iniciar] = useTransition();
  const mudou = canonico(config) !== salvo;

  function alternar(papel: PapelEditavel, r: Recurso, a: string) {
    setConfig((c) => {
      const lista = new Set((c[papel]?.[r] as readonly string[] | undefined) ?? []);
      if (lista.has(a)) {
        lista.delete(a);
        if (a === "ver") lista.clear(); // sem "ver", nada mais faz sentido nesse recurso
      } else lista.add(a);
      // normaliza: inclui "ver" quando há outra ação marcada
      return { ...c, [papel]: normalizarPermissoes({ ...c[papel], [r]: [...lista] }) };
    });
  }

  return (
    <div className={`flex flex-col gap-4 ${pendente ? "cursor-progress" : ""}`}>
      {aviso && (
        <div role="alert" className={`rounded-xl border p-3 text-sm font-semibold ${aviso.erro ? "border-marca text-marca" : "border-borda bg-superficie"}`}>
          {aviso.texto}
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        {RECURSOS.map((r) => {
          const soAdmin = SO_ADMIN.includes(r);
          return (
            <section key={r} className="cartao flex flex-col gap-2">
              <h2 className="text-lg font-black">{nomeRecurso[r]}</h2>
              {soAdmin && <p className="text-sm text-suave">Só o Admin. Assim ninguém consegue se promover a Admin.</p>}
              {r === "usuario" && (
                <p className="text-sm text-suave">
                  Quem não é Admin nunca cria nem mexe em contas de Admin, nem muda o próprio papel. Esta tela de permissões continua só do Admin.
                </p>
              )}
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs tracking-wide text-suave uppercase">
                    <th className="py-1 font-bold">Pode…</th>
                    {PAPEIS_EDITAVEIS.map((p) => (
                      <th key={p} className="w-20 py-1 text-center font-bold sm:w-24">
                        {nomePapel[p]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(acoes[r] as readonly string[]).map((a) => (
                    <tr key={a} className="border-t border-borda">
                      <td className="py-1.5 pr-2">{(nomeAcao[r] as Record<string, string>)[a]}</td>
                      {PAPEIS_EDITAVEIS.map((p) => {
                        const marcado = !soAdmin && tem(config, p, r, a);
                        const ehPadrao = !soAdmin && (padrao[p][r] as readonly string[] | undefined)?.includes(a);
                        return (
                          <td key={p} className="text-center">
                            <label className="inline-flex size-10 cursor-pointer items-center justify-center rounded-lg hover:bg-superficie">
                              <input
                                type="checkbox"
                                checked={marcado}
                                disabled={soAdmin || pendente}
                                onChange={() => alternar(p, r, a)}
                                aria-label={`${nomePapel[p]}: ${(nomeAcao[r] as Record<string, string>)[a]}`}
                                title={ehPadrao ? "Marcado no padrão" : "Desmarcado no padrão"}
                                className="size-5 accent-marca"
                              />
                            </label>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          );
        })}
      </div>

      <div className="cromo sticky bottom-3 flex flex-wrap items-center gap-2 p-3">
        <button
          className="botao"
          disabled={!mudou || pendente}
          onClick={() =>
            iniciar(async () => {
              const r = await salvarPermissoes(config);
              if (r.ok) {
                setConfig(r.config);
                setSalvo(canonico(r.config));
                setBase(r.config);
                setAviso({ texto: "Permissões salvas. Já valem para todos." });
                router.refresh();
              } else setAviso({ texto: r.erro, erro: true });
            })
          }
        >
          {pendente ? "Salvando…" : "Salvar permissões"}
        </button>
        {mudou && (
          <button className="botao-secundario" disabled={pendente} onClick={() => setConfig(base)}>
            Desfazer
          </button>
        )}
        {ajustado && (
          <button
            className="botao-secundario"
            disabled={pendente}
            onClick={() =>
              confirm("Voltar todas as permissões para o padrão do portal?") &&
              iniciar(async () => {
                const r = await restaurarPermissoes();
                if (r.ok) {
                  const p: ConfigPermissoes = { lider: padrao.lider, voluntario: padrao.voluntario };
                  setConfig(p);
                  setSalvo(canonico(p));
                  setBase(p);
                  setAviso({ texto: "Permissões voltaram ao padrão." });
                  router.refresh();
                } else setAviso({ texto: r.erro, erro: true });
              })
            }
          >
            Restaurar padrão
          </button>
        )}
        {mudou && <span className="text-sm font-semibold text-marca">Alterações não salvas</span>}
      </div>
    </div>
  );
}
