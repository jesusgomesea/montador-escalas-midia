// Ícone do iPhone ("Adicionar à Tela de Início").
import { ImageResponse } from "next/og";
import { DesenhoIcone } from "./icone-desenho";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(<DesenhoIcone tamanho={180} />, size);
}
