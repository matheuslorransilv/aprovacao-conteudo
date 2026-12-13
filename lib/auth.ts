import "server-only";
import { cookies } from "next/headers";
import { createHash, timingSafeEqual } from "crypto";

export const SESSION_COOKIE = "admin_session";

/** Senha do painel. Localmente (sem ADMIN_PASSWORD) a senha é "admin". */
export function adminPassword(): string | null {
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD;
  return process.env.NODE_ENV === "production" ? null : "admin";
}

export function sessionToken(password: string) {
  return createHash("sha256").update(`aprovacao:${password}`).digest("hex");
}

export function safeEqual(a: string, b: string) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export function isValidSession(value: string | undefined) {
  const password = adminPassword();
  if (!password || !value) return false;
  return safeEqual(value, sessionToken(password));
}

export async function isAdmin() {
  const store = await cookies();
  return isValidSession(store.get(SESSION_COOKIE)?.value);
}
