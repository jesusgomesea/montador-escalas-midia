// Fundo vivo: formas vermelhas desfocadas (lembram a chama do logo) com deriva lenta.
// Sem isso o vidro vira só cinza. Fica atrás de tudo e não recebe cliques.
export function Cena() {
  return (
    <div className="cena" aria-hidden="true">
      <svg viewBox="0 0 1200 900" preserveAspectRatio="xMidYMid slice">
        <defs>
          <filter id="desfoque" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="70" />
          </filter>
        </defs>
        <g filter="url(#desfoque)">
          <g className="deriva-a">
            <path d="M-60 640 C 180 420, 420 760, 700 520 S 1140 380, 1280 560 L 1280 980 L -60 980 Z" fill="#cc0000" opacity=".55" />
            <ellipse cx="980" cy="160" rx="260" ry="150" fill="#ff5a3c" opacity=".45" />
          </g>
          <g className="deriva-b">
            <path d="M120 120 C 300 40, 420 260, 260 360 S 40 300, 120 120 Z" fill="#d10000" opacity=".4" />
            <ellipse cx="640" cy="420" rx="200" ry="120" fill="#ff8a3d" opacity=".25" />
          </g>
        </g>
      </svg>
    </div>
  );
}
