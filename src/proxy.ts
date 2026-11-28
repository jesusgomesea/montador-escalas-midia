// Filtro rápido: sem cookie de sessão, manda para /login.
// A checagem de verdade (assinatura, conta ativa, permissão) fica em src/lib/auth/servidor.ts.
import { NextResponse, type NextRequest } from "next/server";

export function proxy(req: NextRequest) {
  if (req.nextUrl.pathname === "/login" || req.nextUrl.pathname === "/primeiro-acesso") return NextResponse.next();
  if (!req.cookies.has("sessao")) return NextResponse.redirect(new URL("/login", req.nextUrl));
  return NextResponse.next();
}

export const config = {
  // Não roda em arquivos estáticos nem imagens.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)"],
};
