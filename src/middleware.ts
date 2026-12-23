import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/** Endereço oficial em produção (ex.: https://controleclinico.com). */
function officialOrigin(): URL | null {
  if (process.env.VERCEL_ENV !== "production" || !process.env.BETTER_AUTH_URL) return null;
  try {
    return new URL(process.env.BETTER_AUTH_URL);
  } catch {
    return null;
  }
}

export function middleware(request: NextRequest) {
  // Os endereços antigos da Vercel (*.vercel.app) levam para o domínio oficial.
  // A URL própria de cada deploy (VERCEL_URL) continua abrindo, para conferência.
  const official = officialOrigin();
  const host = request.headers.get("host") ?? "";
  if (official && host.endsWith(".vercel.app") && host !== process.env.VERCEL_URL && host !== official.host) {
    const target = new URL(request.nextUrl.pathname + request.nextUrl.search, official);
    return NextResponse.redirect(target, 308);
  }
  const headers = new Headers(request.headers);
  headers.set("x-pathname", request.nextUrl.pathname);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Cache-Control", "private, no-store, max-age=0, must-revalidate");
  response.headers.set("CDN-Cache-Control", "no-store");
  response.headers.set("Vercel-CDN-Cache-Control", "no-store");
  response.headers.set("Vary", "Cookie");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png|manifest.webmanifest|opengraph-image|brand|images|fonts).*)"],
};
