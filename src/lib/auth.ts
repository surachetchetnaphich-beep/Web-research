import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export type UserRole = "ADVISOR" | "CO_ADVISOR" | "STUDENT";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  studentCode?: string | null;
}

export const SESSION_COOKIE_NAME = "thesis_tracker_session";

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET ||
    "grad-thesis-tracker-secret-key-change-in-production-2026";
  return new TextEncoder().encode(secret);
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

export function getRoleLabel(role: string): string {
  switch (role) {
    case "ADVISOR":
      return "อาจารย์ที่ปรึกษาหลัก (Admin)";
    case "CO_ADVISOR":
      return "อาจารย์ที่ปรึกษาร่วม";
    case "STUDENT":
      return "นักศึกษาปริญญาโท";
    default:
      return role;
  }
}

export function getRoleBadgeColor(role: string): string {
  switch (role) {
    case "ADVISOR":
      return "bg-indigo-100 text-indigo-800 border-indigo-200";
    case "CO_ADVISOR":
      return "bg-teal-100 text-teal-800 border-teal-200";
    case "STUDENT":
      return "bg-slate-100 text-slate-700 border-slate-200";
    default:
      return "bg-gray-100 text-gray-700 border-gray-200";
  }
}
