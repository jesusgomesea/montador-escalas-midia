// Página de apresentação (quem não está logado). Só HTML + CSS: nada de biblioteca de animação.
import Link from "next/link";
import { Logo } from "./logo";
import { BotaoTema } from "./tema";

const recursos = [
  { titulo: "Sorteio justo", texto: "Equilibra quem serviu mais e menos, respeita funções, dias habituais e evita a mesma pessoa duas vezes no dia." },
  { titulo: "Semanas e eventos", texto: "Cultos da semana, conferências e acampamentos de vários dias — cada programação no seu dia." },
  { titulo: "Trocas em um toque", texto: "Não vai poder? O voluntário avisa pelo celular, o líder sorteia o substituto num toque e fica tudo registrado." },
  { titulo: "Pronto para o grupo", texto: "Texto no formato do WhatsApp e imagem 1080×1350 com a identidade da igreja, gerados na hora." },
];

export function Landing() {
  return (
    <div className="pagina !pb-0">
      <header className="flex items-center justify-between gap-3 border-b border-borda py-3">
        <Logo className="h-9 w-auto sm:h-10" />
        <nav className="flex items-center gap-2" aria-label="Acesso">
          <BotaoTema />
          <Link href="/login" className="botao-secundario">
            Entrar
          </Link>
        </nav>
      </header>

      <main className="flex-1">
        <section className="grid grid-cols-1 items-end gap-x-16 gap-y-14 py-14 sm:py-20 lg:grid-cols-[1.45fr_1fr] lg:py-24">
          <div className="flex flex-col items-start gap-7">
            <p className="text-sm font-semibold text-suave">Ministério de Mídia, IBN Teresina</p>
            <h1 className="text-[clamp(2.5rem,1.2rem+5vw,4.75rem)] leading-[1.02] font-extrabold tracking-[-0.04em] text-balance">
              A escala do <span className="text-marca">ministério</span>, sem planilha e sem correria.
            </h1>
            <p className="max-w-[34rem] text-lg leading-relaxed text-suave">
              Os líderes montam e sorteiam em minutos. Os voluntários veem quando servem, marcam os dias em que podem e pedem troca pelo celular.
            </p>
            <Link href="/escala" className="botao !min-h-13 px-7 !text-base">
              Ver a escala publicada
            </Link>
          </div>

          {/* Exemplo ilustrativo de um culto na escala */}
          <div aria-hidden="true" className="border-t border-texto pt-5">
            <p className="text-sm font-semibold text-suave">Domingo, 18h</p>
            <p className="titulo-secao mt-1">Culto da Família</p>
            <dl className="lista mt-5">
              {[
                ["Projeção", "Ana Souza"],
                ["Transmissão", "Bruno Lima"],
                ["Fotos", "Carla Mendes"],
              ].map(([f, n]) => (
                <div key={f} className="flex items-baseline justify-between gap-4 py-3">
                  <dt className="text-suave">{f}</dt>
                  <dd className="font-semibold">{n}</dd>
                </div>
              ))}
            </dl>
            <p className="border-t border-borda pt-3 text-sm text-suave">
              Troca registrada: <span className="line-through">Davi</span> → <span className="font-semibold text-texto">Elisa</span>
            </p>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-x-12 gap-y-10 border-t border-borda py-14 sm:grid-cols-2 lg:grid-cols-4">
          {recursos.map((r) => (
            <article key={r.titulo} className="flex flex-col gap-2">
              <h2 className="titulo-item">{r.titulo}</h2>
              <p className="apoio">{r.texto}</p>
            </article>
          ))}
        </section>
      </main>

      <footer className="border-t border-borda py-8 text-sm text-suave">Igreja Batista Nacional de Teresina · Ministério de Mídia</footer>
    </div>
  );
}
