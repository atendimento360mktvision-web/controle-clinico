import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

export function sameOrigin(request: Request, path: string) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") ?? "http";
  return new URL(path, host ? `${proto}://${host}` : request.url);
}

export function redirectTo(request: Request, path: string, cookies?: Response) {
  const response = NextResponse.redirect(sameOrigin(request, path), 303);
  if (cookies) {
    for (const cookie of cookies.headers.getSetCookie()) response.headers.append("set-cookie", cookie);
  }
  return response;
}

export function rememberClinic(response: NextResponse, request: Request, clinicId: string) {
  const secure = (request.headers.get("x-forwarded-proto") ?? "http") === "https";
  response.headers.append("set-cookie", `cc_clinic=${clinicId}; Path=/; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`);
}

export async function authPost(request: Request, path: string, body: unknown) {
  const headers = new Headers(request.headers);
  headers.set("content-type", "application/json");
  headers.delete("content-length");
  return auth.handler(new Request(new URL(path, request.url), {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  }));
}
