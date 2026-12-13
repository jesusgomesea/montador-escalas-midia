// Desenho do ícone do app (vermelho da igreja, "IBN" e "MÍDIA"), usado no manifesto e no ícone do iPhone.
// Gerado na hora com ImageResponse: não há PNG para manter quando a marca mudar.
export function DesenhoIcone({ tamanho, margem = 0 }: { tamanho: number; margem?: number }) {
  const area = tamanho * (1 - margem * 2);
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#cc0000" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", color: "white", fontFamily: "sans-serif" }}>
        <div style={{ fontSize: area * 0.36, fontWeight: 900, letterSpacing: -area * 0.012, lineHeight: 1 }}>IBN</div>
        <div style={{ marginTop: area * 0.03, fontSize: area * 0.12, fontWeight: 700, letterSpacing: area * 0.02, opacity: 0.9 }}>MÍDIA</div>
      </div>
    </div>
  );
}
