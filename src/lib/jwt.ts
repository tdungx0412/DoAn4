import { SignJWT, jwtVerify } from "jose";
import type { SessionPayload } from "@/lib/definitions";

const ROLES = ["TEACHER", "STUDENT", "ADMIN"] as const;

function getKey() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("SESSION_SECRET chưa được đặt hoặc quá ngắn (xem .env.example)");
  }
  return new TextEncoder().encode(secret);
}

export async function encrypt(payload: SessionPayload): Promise<string> {
  return new SignJWT({ userId: payload.userId, role: payload.role })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(payload.expiresAt)
    .sign(getKey());
}

/** Trả về payload nếu token hợp lệ và còn hạn, ngược lại trả về null. */
export async function decrypt(
  token: string | undefined,
): Promise<{ userId: string; role: SessionPayload["role"]; iat: number | undefined } | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getKey(), { algorithms: ["HS256"] });
    const { userId, role, iat } = payload as { userId?: unknown; role?: unknown; iat?: unknown };
    if (typeof userId !== "string") return null;
    if (typeof role !== "string" || !(ROLES as readonly string[]).includes(role)) return null;
    return { userId, role: role as SessionPayload["role"], iat: typeof iat === "number" ? iat : undefined };
  } catch {
    return null;
  }
}
