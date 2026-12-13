// Manifesto do app instalável (PWA): no celular, "Adicionar à tela inicial" abre o portal como um app.
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mídia IBN Teresina",
    short_name: "Mídia IBN",
    description: "Escala de voluntários do Ministério de Mídia",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f7f5f3",
    theme_color: "#cc0000",
    lang: "pt-BR",
    icons: [
      { src: "/icones/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icones/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icones/maskable", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
