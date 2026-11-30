import { NextResponse } from "next/server";
import { getCurrentUser, SESSION_COOKIE_NAME } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST() {
  const session = await getCurrentUser();
  if (session) {
    // Mark user offline immediately while preserving lastLoginAt
    await prisma.user
      .update({
        where: { id: session.id },
        data: { lastActiveAt: new Date(Date.now() - 10 * 60 * 1000) },
      })
      .catch(() => {});
  }

  const response = NextResponse.json({ success: true });
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
