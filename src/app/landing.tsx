// Página de apresentação (quem não está logado). Só HTML + CSS: nada de biblioteca de animação.
import Link from "next/link";
import { Logo } from "./logo";
import { BotaoTema } from "./tema";

const recursos = [
  { icone: "🎲", titulo: "Sorteio justo", texto: "Equilibra quem serviu mais e menos, respeita funções, dias habituais e evita a mesma pessoa duas vezes no dia." },
  { icone: "📅", titulo: "Semanas e eventos", texto: "Cultos da semana, conferências e acampamentos de vários dias — cada programação no seu dia." },
  { icone: "🔁", titulo: "Trocas em um toque", texto: "Não vai poder? O voluntário avisa pelo celular, o líder sorteia o substituto num toque e fica tudo registrado." },
  { icone: "💬", titulo: "Pronto para o grupo", texto: "Texto no formato do WhatsApp e imagem 1080×1350 com a identidade da igreja, gerados na hora." },
];

export function Landing() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:px-10">
        <Logo className="h-10 w-auto sm:h-12" />
        <nav className="flex items-center gap-2" aria-label="Acesso">
          <BotaoTema />
          <Link href="/login" className="botao-secundario">
            Entrar
          </Link>
        </nav>
      </header>

      <main className="mx-auto grid w-full grid-cols-1 max-w-7xl flex-1 items-center gap-10 px-4 pb-16 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:gap-16 lg:px-10">
        <section className="flex flex-col gap-6 pt-6 lg:pt-0">
          <p className="w-fit rounded-full border border-borda bg-superficie px-3 py-1 text-xs font-bold tracking-wide text-marca uppercase">
            Ministério de Mídia · IBN Teresina
          </p>
          <h1 className="titulo-landing text-[clamp(2.4rem,6vw,4.75rem)] leading-[0.95] font-black tracking-tight">
            A escala do <span className="text-marca">ministério</span>, sem planilha e sem correria.
          </h1>
          <p className="max-w-xl text-lg text-suave">
            Os líderes montam e sorteiam em minutos. Os voluntários veem quando servem, marcam os dias em que podem e pedem troca pelo celular.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/escala" className="botao px-6 text-base">
              Ver a escala publicada →
            </Link>
            <Link href="/login" className="botao-secundario px-5 text-base">
              Entrar
            </Link>
          </div>
        </section>

        {/* Prévia ilustrativa: um cartão de escala "flutuando" (só CSS) */}
        <section aria-hidden="true" className="relative mx-auto w-full max-w-md lg:max-w-none">
          <div className="previa cartao flex flex-col gap-3 !p-6">
            <p className="text-xs font-black tracking-wide text-marca uppercase">Domingo · 18h</p>
            <p className="text-2xl font-black">Culto da Família</p>
            {[
              ["🖥️", "Projeção", "Ana Souza"],
              ["🎥", "Transmissão", "Bruno Lima"],
              ["📸", "Fotos", "Carla Mendes"],
            ].map(([e, f, n]) => (
              <div key={f} className="flex items-center justify-between rounded-xl border border-borda bg-fundo/50 px-3 py-2">
                <span className="text-sm text-suave">
                  <span className="mr-2 text-lg">{e}</span>
                  {f}
                </span>
                <span className="font-bold">{n}</span>
              </div>
            ))}
          </div>
          <div className="previa-2 cartao absolute -right-3 -bottom-12 hidden !p-4 sm:block">
            <p className="text-xs font-bold text-suave">Troca registrada</p>
            <p className="text-sm font-bold">
              <span className="text-suave line-through">Davi</span> → Elisa
            </p>
          </div>
        </section>
      </main>

      <section className="mx-auto grid w-full grid-cols-1 max-w-7xl gap-4 px-4 pb-16 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-10">
        {recursos.map((r) => (
          <article key={r.titulo} className="cartao surgir flex flex-col gap-2">
            <span className="text-3xl" aria-hidden="true">
              {r.icone}
            </span>
            <h2 className="text-lg font-black">{r.titulo}</h2>
            <p className="text-sm text-suave">{r.texto}</p>
          </article>
        ))}
      </section>

      <footer className="border-t border-borda py-6 text-center text-sm text-suave">Igreja Batista Nacional de Teresina · Ministério de Mídia</footer>
    </div>
  );
}
