import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const adminCookie = "coffee_admin";
export const adminLifetime = 60 * 60;

export function safeEqual(left: string, right: string) {
  const digest = (text: string) => createHash("sha256").update(text).digest();
  return timingSafeEqual(digest(left), digest(right));
}

export function signSession(expires: number, secret: string) {
  const signature = createHmac("sha256", secret).update(String(expires)).digest("base64url");
  return `${expires}.${signature}`;
}

export function validSession(value: string, secret: string, now = Math.floor(Date.now() / 1000)) {
  if (secret.length < 32 || !/^\d{10,12}\.[A-Za-z0-9_-]{43}$/.test(value)) return false;
  const expires = Number(value.split(".")[0]);
  return expires > now && expires <= now + adminLifetime && safeEqual(value, signSession(expires, secret));
}
