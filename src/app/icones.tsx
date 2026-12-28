// Ícones de linha, na cor do texto. Um desenho só para cada ideia, em todo o portal.
const desenhos = {
  sino: "M6 9a6 6 0 0 1 12 0c0 6 2.5 7 2.5 7h-17S6 15 6 9M10 20a2.2 2.2 0 0 0 4 0",
  sol: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
  lua: "M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5",
  dado: "M6 3.5h12A2.5 2.5 0 0 1 20.5 6v12a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 18V6A2.5 2.5 0 0 1 6 3.5M8.5 8.5m-.35 0a.35 .35 0 1 0 .7 0 .35 .35 0 1 0-.7 0M15.5 8.5m-.35 0a.35 .35 0 1 0 .7 0 .35 .35 0 1 0-.7 0M12 12m-.35 0a.35 .35 0 1 0 .7 0 .35 .35 0 1 0-.7 0M8.5 15.5m-.35 0a.35 .35 0 1 0 .7 0 .35 .35 0 1 0-.7 0M15.5 15.5m-.35 0a.35 .35 0 1 0 .7 0 .35 .35 0 1 0-.7 0",
  cadeado: "M6.5 11h11A1.5 1.5 0 0 1 19 12.5v6a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5v-6A1.5 1.5 0 0 1 6.5 11M8 11V8a4 4 0 0 1 8 0v3",
  cadeadoAberto: "M6.5 11h11A1.5 1.5 0 0 1 19 12.5v6a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5v-6A1.5 1.5 0 0 1 6.5 11M8 11V7.5a4 4 0 0 1 7.7-1.5",
  joinha: "M7.5 10.5v9.5H4.5a1 1 0 0 1-1-1v-7.5a1 1 0 0 1 1-1zM7.5 10.5 11.5 3a2.5 2.5 0 0 1 2.5 2.5V9h4.7a2 2 0 0 1 2 2.3l-1.2 7a2 2 0 0 1-2 1.7h-10",
  celular: "M8 2.5h8A1.5 1.5 0 0 1 17.5 4v16a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 20V4A1.5 1.5 0 0 1 8 2.5M11 18.5h2",
  fechar: "M6 6l12 12M18 6 6 18",
  cima: "M12 19V5M6 11l6-6 6 6",
  baixo: "M12 5v14M6 13l6 6 6-6",
  abre: "M6 9l6 6 6-6",
  calendario: "M5 5h14a1.5 1.5 0 0 1 1.5 1.5v12A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5v-12A1.5 1.5 0 0 1 5 5M3.5 10h17M8 3v4M16 3v4",
  claquete: "M4 10.5h16V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 10.5 3.3 7.2 18.9 4l.7 3.3zM8.5 6.2l2 3M13.5 5.2l2 3",
  proibido: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17M6 6l12 12",
  colar: "M9 4H6.5A1.5 1.5 0 0 0 5 5.5v14A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-14A1.5 1.5 0 0 0 17.5 4H15M9 2.5h6v3.5H9zM9 11h6M9 15h4",
} as const;

export type NomeIcone = keyof typeof desenhos;

export function Icone({ nome, className = "size-5" }: { nome: NomeIcone; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={nome === "dado" ? 1.9 : 1.7} strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`} aria-hidden="true">
      <path d={desenhos[nome]} />
    </svg>
  );
}
