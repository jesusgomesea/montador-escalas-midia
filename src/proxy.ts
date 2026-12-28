// Filtro rápido: sem cookie de sessão, manda para /login.
// A checagem de verdade (assinatura, conta ativa, permissão) fica em src/lib/auth/servidor.ts.
import { NextResponse, type NextRequest } from "next/server";

export function proxy(req: NextRequest) {
  // Públicas: página inicial (landing / painel), login, primeiro acesso, a escala publicada e o manifesto do app.
  const p = req.nextUrl.pathname;
  if (p === "/" || p === "/login" || p === "/primeiro-acesso" || p === "/escala") return NextResponse.next();
  // App instalável: o celular busca o manifesto e os ícones antes de alguém entrar.
  if (p === "/manifest.webmanifest" || p.startsWith("/icones/") || p === "/apple-icon") return NextResponse.next();
  // Lembretes: o arquivo das notificações é público; a rota da tarefa diária confere a própria senha.
  if (p === "/sw.js" || p === "/api/lembretes") return NextResponse.next();
  if (!req.cookies.has("sessao")) return NextResponse.redirect(new URL("/login", req.nextUrl));
  return NextResponse.next();
}

export const config = {
  // Não roda em arquivos estáticos nem imagens.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)"],
};
