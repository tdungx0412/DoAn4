import "server-only";
import { cookies } from "next/headers";
import { encrypt } from "@/lib/jwt";
import type { SessionPayload } from "@/lib/definitions";
import { cookieSecure } from "@/lib/env-check";

export const SESSION_COOKIE = "session";
const SESSION_DAYS = 7;

export async function createSession(userId: string, role: SessionPayload["role"]) {
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  const token = await encrypt({ userId, role, expiresAt });
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: cookieSecure(process.env),
    expires: expiresAt,
    sameSite: "lax",
    path: "/",
  });
}

export async function deleteSession() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}
