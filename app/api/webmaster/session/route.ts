import { NextResponse } from "next/server";
import { createSessionToken, isWebmasterAuthenticated, SESSION_COOKIE, verifyCredentials, webmasterEmail } from "@/lib/webmaster";

export async function GET() {
  const authenticated = await isWebmasterAuthenticated();
  return NextResponse.json({ authenticated, email: authenticated ? webmasterEmail() : undefined });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email : "";
  const password = typeof body?.password === "string" ? body.password : "";

  const check = verifyCredentials(email, password);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const res = NextResponse.json({ authenticated: true, email: webmasterEmail() });
  res.cookies.set(SESSION_COOKIE, createSessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ authenticated: false });
  res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  return res;
}
