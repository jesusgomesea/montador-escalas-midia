"use client";
import { useEffect, useState, useTransition } from "react";
import { nomePapel, PAPEIS, type Papel } from "@/lib/auth/permissoes.ts";
import type { UsuarioPublico } from "@/lib/dados/usuarios.ts";
import { alterarConta, criarConta, sugerir } from "./actions";

type Aviso = { texto: string; erro?: boolean } | null;

export function Gerenciar({ inicial, eu }: { inicial: UsuarioPublico[]; eu: string }) {
  const [usuarios, setUsuarios] = useState(inicial);
  const [aviso, setAviso] = useState<Aviso>(null);
  const [pendente, iniciar] = useTransition();

  function executar(acao: () => Promise<{ ok: true; usuarios: UsuarioPublico[]; aviso?: string } | { ok: false; erro: string }>, depois?: () => void) {
    iniciar(async () => {
      const r = await acao();
      if (r.ok) {
        setUsuarios(r.usuarios);
        setAviso(r.aviso ? { texto: r.aviso } : null);
        depois?.();
      } else setAviso({ texto: r.erro, erro: true });
    });
  }

  const ativos = usuarios.filter((u) => u.ativo).length;

  return (
    <div className={`flex flex-col gap-5 ${pendente ? "cursor-progress" : ""}`}>
      {aviso && (
        <div
          role="alert"
          className={`flex items-start justify-between gap-3 rounded-xl border p-3 text-sm font-semibold ${
            aviso.erro ? "border-marca bg-fundo text-marca" : "border-borda bg-superficie"
          }`}
        >
          <span>{aviso.texto}</span>
          <button className="shrink-0 opacity-60 hover:opacity-100" onClick={() => setAviso(null)} aria-label="Fechar aviso">
            ✕
          </button>
        </div>
      )}

      <NovaConta pendente={pendente} aoCriar={(dados, limpar) => executar(() => criarConta(dados), limpar)} />

      <section className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-black">Contas</h2>
          <span className="text-sm text-suave">
            {ativos} ativa{ativos === 1 ? "" : "s"} de {usuarios.length}
          </span>
        </div>
        <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
        {usuarios.map((u) => (
          <LinhaConta
            key={u.usuario}
            conta={u}
            souEu={u.usuario === eu}
            pendente={pendente}
            alterar={(m) => executar(() => alterarConta(u.usuario, m))}
          />
        ))}
        </div>
      </section>
    </div>
  );
}

function NovaConta({
  pendente,
  aoCriar,
}: {
  pendente: boolean;
  aoCriar: (d: { nome: string; usuario: string; papel: Papel; senha: string }, limpar: () => void) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState("");
  const [usuario, setUsuario] = useState("");
  const [sugestao, setSugestao] = useState("");
  const [papel, setPapel] = useState<Papel>("lider");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");

  // Sugere o nome de usuário enquanto digita o nome (ex.: "Claudio Ribeiro Silva" → claudio.silva).
  useEffect(() => {
    if (!nome.trim()) return;
    const t = setTimeout(() => sugerir(nome).then(setSugestao).catch(() => {}), 350);
    return () => clearTimeout(t);
  }, [nome]);

  const limpar = () => {
    setNome("");
    setUsuario("");
    setSugestao("");
    setSenha("");
    setPapel("lider");
    setAberto(false);
  };

  if (!aberto)
    return (
      <button className="botao self-start" onClick={() => setAberto(true)}>
        + Nova conta
      </button>
    );

  return (
    <form
      className="cartao flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (senha.length < 8) return setErro("A senha precisa ter pelo menos 8 caracteres.");
        setErro("");
        aoCriar({ nome, usuario: usuario.trim().toLowerCase(), papel, senha }, limpar);
      }}
    >
      <h2 className="text-lg font-black">Nova conta</h2>
      <label className="rotulo">
        Nome completo
        <input value={nome} onChange={(e) => setNome(e.target.value)} required autoComplete="off" className="campo" placeholder="Ex.: Claudio Ribeiro Silva" />
      </label>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="rotulo">
          Usuário
          <input
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
            placeholder={nome.trim() ? sugestao || "…" : "gerado do nome"}
            autoCapitalize="none"
            spellCheck={false}
            autoComplete="off"
            className="campo"
          />
          <span className="text-xs font-normal text-suave">Deixe vazio para usar a sugestão.</span>
        </label>
        <label className="rotulo">
          Papel
          <select value={papel} onChange={(e) => setPapel(e.target.value as Papel)} className="campo">
            {PAPEIS.map((p) => (
              <option key={p} value={p}>
                {nomePapel[p]}
              </option>
            ))}
          </select>
          <span className="text-xs font-normal text-suave">
            {papel === "admin" ? "Tudo, inclusive gerenciar contas." : "Monta, sorteia, troca, publica e fecha a semana."}
          </span>
        </label>
      </div>
      <label className="rotulo">
        Senha inicial <span className="font-normal text-suave">(mín. 8 caracteres — passe para a pessoa)</span>
        <input type="text" value={senha} onChange={(e) => setSenha(e.target.value)} required minLength={8} autoComplete="off" spellCheck={false} className="campo" />
      </label>
      {erro && <p className="text-sm font-semibold text-marca">{erro}</p>}
      <div className="flex gap-2">
        <button type="submit" className="botao" disabled={pendente || !nome.trim()}>
          {pendente ? "Criando…" : "Criar conta"}
        </button>
        <button type="button" className="botao-secundario" onClick={limpar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

function LinhaConta({
  conta,
  souEu,
  pendente,
  alterar,
}: {
  conta: UsuarioPublico;
  souEu: boolean;
  pendente: boolean;
  alterar: (m: { papel?: Papel; ativo?: boolean; senha?: string }) => void;
}) {
  const [trocandoSenha, setTrocandoSenha] = useState(false);
  const [senha, setSenha] = useState("");

  return (
    <article className={`cartao flex flex-col gap-3 ${conta.ativo ? "" : "opacity-70"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-bold">
            {conta.nome} {souEu && <span className="text-sm font-semibold text-suave">(você)</span>}
          </p>
          <p className="truncate text-sm text-suave">
            {conta.usuario}
            {!conta.ativo && <span className="ml-2 font-bold text-marca">Bloqueada</span>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={conta.papel}
            disabled={pendente}
            aria-label={`Papel de ${conta.nome}`}
            className="campo !min-h-9 !py-1 text-sm"
            onChange={(e) => {
              const novo = e.target.value as Papel;
              if (confirm(`Mudar ${conta.nome} para ${nomePapel[novo]}? A pessoa precisará entrar de novo.`)) alterar({ papel: novo });
              else e.target.value = conta.papel;
            }}
          >
            {PAPEIS.map((p) => (
              <option key={p} value={p}>
                {nomePapel[p]}
              </option>
            ))}
          </select>
          <button className="botao-secundario" disabled={pendente} onClick={() => setTrocandoSenha((v) => !v)}>
            Trocar senha
          </button>
          {!souEu && (
            <button
              className="botao-secundario"
              disabled={pendente}
              onClick={() => {
                if (!conta.ativo) alterar({ ativo: true });
                else if (confirm(`Bloquear ${conta.nome}? A pessoa sai de todos os aparelhos e não consegue mais entrar.`)) alterar({ ativo: false });
              }}
            >
              {conta.ativo ? "Bloquear" : "Desbloquear"}
            </button>
          )}
        </div>
      </div>
      {trocandoSenha && (
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (senha.length < 8) return;
            alterar({ senha });
            setSenha("");
            setTrocandoSenha(false);
          }}
        >
          <input
            type="text"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            placeholder="Nova senha (mín. 8 caracteres)"
            aria-label={`Nova senha de ${conta.nome}`}
            autoComplete="off"
            spellCheck={false}
            minLength={8}
            className="campo min-w-56 flex-1"
          />
          <button type="submit" className="botao" disabled={pendente || senha.length < 8}>
            Salvar senha
          </button>
        </form>
      )}
    </article>
  );
}
