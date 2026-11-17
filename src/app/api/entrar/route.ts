import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

function sameOrigin(request: Request, path: string) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") ?? "http";
  return new URL(path, host ? `${proto}://${host}` : request.url);
}

function back(request: Request, code: string) {
  return NextResponse.redirect(sameOrigin(request, `/entrar?erro=${code}`), 303);
}

export async function POST(request: Request) {
  const form = await request.formData();
  const email = String(form.get("email") ?? "");
  const password = String(form.get("password") ?? "");
  const headers = new Headers(request.headers);
  headers.set("content-type", "application/json");
  headers.delete("content-length");
  // auth.api.signInEmail skips the HTTP rate limit. The handler is the
  // /sign-in/email route, so the custom window still applies.
  const signIn = await auth.handler(new Request(new URL("/api/auth/sign-in/email", request.url), {
    method: "POST",
    headers,
    body: JSON.stringify({ email, password, callbackURL: "/" }),
  }));
  if (signIn.status === 429) return back(request, "limite");
  if (!signIn.ok) return back(request, "1");
  const redirect = NextResponse.redirect(sameOrigin(request, "/api/pos-entrar"), 303);
  for (const cookie of signIn.headers.getSetCookie()) redirect.headers.append("set-cookie", cookie);
  return redirect;
}
