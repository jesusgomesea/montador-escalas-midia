// Fundo vivo: manchas vermelhas suaves (lembram a chama do logo), feitas só com gradientes
// do CSS (ver .cena em globals.css). Sem filtro SVG e sem animação: o navegador pinta uma vez
// e reaproveita — antes, o desfoque animado obrigava a redesenhar tudo a cada quadro.
export function Cena() {
  return <div className="cena" aria-hidden="true" />;
}
