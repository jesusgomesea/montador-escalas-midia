import type { Metadata, Viewport } from "next";
import { Montserrat } from "next/font/google";
import { Cena } from "./cena";
import { GuardaTema, scriptTema } from "./tema";
import "./globals.css";

const montserrat = Montserrat({ variable: "--font-montserrat", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Mídia IBN Teresina",
  description: "Portal do Ministério de Mídia — escala de voluntários",
  applicationName: "Mídia IBN",
  appleWebApp: { capable: true, title: "Mídia IBN", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f5f3" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0c0d" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: o script de tema muda data-theme antes do React assumir.
    <html lang="pt-BR" className={`${montserrat.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: scriptTema }} />
      </head>
      <body className="flex min-h-full flex-col">
        <GuardaTema />
        <Cena />
        <div className="app flex flex-1 flex-col">{children}</div>
      </body>
    </html>
  );
}
