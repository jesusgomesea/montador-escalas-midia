import { Suspense } from "react";
import { exigirUsuario } from "@/lib/auth/servidor.ts";
import { nomePapel } from "@/lib/auth/permissoes.ts";
import { sair } from "./login/actions";

export default function Inicio() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4">
      <Suspense fallback={<p className="text-sm opacity-60">Carregando…</p>}>
        <Painel />
      </Suspense>
    </main>
  );
}

async function Painel() {
  const u = await exigirUsuario();
  return (
    <>
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight">Olá, {u.nome.split(" ")[0]}</h1>
          <p className="text-sm opacity-70">
            {u.usuario} · {nomePapel[u.papel]}
          </p>
        </div>
        <form action={sair}>
          <button type="submit" className="botao-secundario">
            Sair
          </button>
        </form>
      </header>
      <section className="cartao">
        <p className="font-semibold">A escala chega na próxima etapa.</p>
        <p className="text-sm opacity-70">Por enquanto, este painel confirma que o login está funcionando.</p>
      </section>
    </>
  );
}
