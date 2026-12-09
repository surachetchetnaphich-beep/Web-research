import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export type UserRole = "ADMIN" | "ADVISOR" | "CO_ADVISOR" | "STUDENT";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  studentCode?: string | null;
}

export const SESSION_COOKIE_NAME = "thesis_tracker_session";

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET?.trim();
  if (secret) {
    return new TextEncoder().encode(secret);
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "JWT_SECRET environment variable must be set in production"
    );
  }
  return new TextEncoder().encode(
    "grad-thesis-tracker-dev-secret-key-do-not-use-in-production"
  );
}

export async function signSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    studentCode: user.studentCode ?? null,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export async function verifySessionToken(
  token: string
): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (!payload.id || !payload.email || !payload.role) {
      return null;
    }
    return {
      id: String(payload.id),
      email: String(payload.email),
      name: String(payload.name),
      role: payload.role as UserRole,
      studentCode: payload.studentCode ? String(payload.studentCode) : null,
    };
  } catch {
    return null;
  }
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export function isAdvisorOrAdmin(role: string): boolean {
  return role === "ADMIN" || role === "ADVISOR";
}
