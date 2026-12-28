import type { Metadata, Viewport } from "next";
import { Montserrat, Newsreader } from "next/font/google";
import { GuardaTema, scriptTema } from "./tema";
import "./globals.css";

const montserrat = Montserrat({ variable: "--font-montserrat", subsets: ["latin"] });
// Só para os versículos: uma voz diferente da do sistema.
const newsreader = Newsreader({ variable: "--font-newsreader", subsets: ["latin"], style: "italic" });

export const metadata: Metadata = {
  title: "Mídia IBN Teresina",
  description: "Portal do Ministério de Mídia — escala de voluntários",
  applicationName: "Mídia IBN",
  appleWebApp: { capable: true, title: "Mídia IBN", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#121212" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: o script de tema muda data-theme antes do React assumir.
    <html lang="pt-BR" className={`${montserrat.variable} ${newsreader.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: scriptTema }} />
      </head>
      <body className="flex min-h-full flex-col">
        <GuardaTema />
        {children}
      </body>
    </html>
  );
}
