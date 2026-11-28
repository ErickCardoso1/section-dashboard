import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";

export const COOKIE = "admin_session";
const DURATION_S = 60 * 60 * 12; // 12 horas

function secret(): string {
  return process.env.SESSION_SECRET || `${process.env.ADMIN_PASSWORD ?? ""}::dashboard`;
}

function sign(expiry: number): string {
  const mac = crypto.createHmac("sha256", secret()).update(String(expiry)).digest("hex");
  return `${expiry}.${mac}`;
}

export function passwordMatches(password: string): boolean {
  const expected = process.env.ADMIN_PASSWORD ?? "";
  if (!expected) return false;
  const a = Buffer.from(password);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function startSession(): Promise<void> {
  const expiry = Math.floor(Date.now() / 1000) + DURATION_S;
  (await cookies()).set(COOKIE, sign(expiry), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: DURATION_S,
  });
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

export async function isLoggedIn(): Promise<boolean> {
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value) return false;
  const [expiryText] = value.split(".");
  const expiry = Number(expiryText);
  if (!expiry || expiry < Date.now() / 1000) return false;
  const expected = sign(expiry);
  return value.length === expected.length && crypto.timingSafeEqual(Buffer.from(value), Buffer.from(expected));
}

/** Use no início das rotas administrativas. Retorna uma resposta 401 ou null. */
export async function requireAdmin(): Promise<Response | null> {
  if (await isLoggedIn()) return null;
  return Response.json({ error: "Entre com a senha de administração." }, { status: 401 });
}
