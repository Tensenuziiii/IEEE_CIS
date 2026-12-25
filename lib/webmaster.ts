import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { team } from "@/data/chapter";

export const SESSION_COOKIE = "cis_webmaster";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function webmasterEmail(): string {
  return (team.find((m) => m.role === "Webmaster")?.email ?? "").trim().toLowerCase();
}

function configuredPassword(): string | null {
  const pw = process.env.WEBMASTER_PASSWORD?.trim();
  if (pw) return pw;
  // shortcut: dev fallback password when .env.local is not set; production requires WEBMASTER_PASSWORD.
  if (process.env.NODE_ENV === "development") return "webmaster123";
  return null;
}

function hmacKey(): string {
  return process.env.WEBMASTER_SESSION_SECRET?.trim() || configuredPassword() || "unconfigured";
}

function sign(payload: string): string {
  return createHmac("sha256", hmacKey()).update(payload).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export function verifyCredentials(email: string, password: string): { ok: true } | { ok: false; status: number; error: string } {
  const expectedPassword = configuredPassword();
  if (!expectedPassword) {
    return { ok: false, status: 503, error: "Webmaster login is not configured. Set WEBMASTER_PASSWORD in .env.local." };
  }
  const expectedEmail = webmasterEmail();
  if (!expectedEmail || email.trim().toLowerCase() !== expectedEmail || !safeEqual(password, expectedPassword)) {
    return { ok: false, status: 401, error: "Invalid Webmaster email or password." };
  }
  return { ok: true };
}

export function createSessionToken(): string {
  const exp = String(Date.now() + SESSION_TTL_MS);
  return `${exp}.${sign(exp)}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token || !configuredPassword()) return false;
  const dot = token.indexOf(".");
  if (dot <= 0) return false;
  const exp = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expNum = Number(exp);
  if (!Number.isFinite(expNum) || expNum < Date.now()) return false;
  return safeEqual(sig, sign(exp));
}

export async function isWebmasterAuthenticated(): Promise<boolean> {
  const jar = await cookies();
  return verifySessionToken(jar.get(SESSION_COOKIE)?.value);
}
