import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isUserOnline } from "@/lib/thesis-utils";

export async function POST() {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  await prisma.user
    .update({
      where: { id: session.id },
      data: { lastActiveAt: now },
    })
    .catch(() => {});

  return NextResponse.json({ ok: true, timestamp: now.toISOString() });
}

export async function GET() {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const me = await prisma.user
    .update({
      where: { id: session.id },
      data: { lastActiveAt: now },
      select: { degreeLevel: true },
    })
    .catch(() => null);

  const isStudent = session.role === "STUDENT";
  const myDegree = me?.degreeLevel || "MASTER";

  // Strict isolation: Students only see Faculty/Admin + classmates of the SAME degreeLevel
  const users = await prisma.user.findMany({
    where: isStudent
      ? {
          OR: [
            { role: { in: ["ADMIN", "ADVISOR", "CO_ADVISOR"] } },
            { role: "STUDENT", degreeLevel: myDegree },
          ],
        }
      : undefined,
    select: {
      id: true,
      name: true,
      role: true,
      degreeLevel: true,
      studentCode: true,
      lastLoginAt: true,
      lastActiveAt: true,
    },
    orderBy: [{ lastActiveAt: "desc" }, { lastLoginAt: "desc" }, { name: "asc" }],
  });

  const presence = users.map((u) => {
    const online = isUserOnline(u.lastActiveAt);
    return {
      id: u.id,
      name: u.name,
      role: u.role,
      degreeLevel: u.degreeLevel,
      studentCode: u.studentCode,
      lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
      lastActiveAt: u.lastActiveAt ? u.lastActiveAt.toISOString() : null,
      isOnline: online,
    };
  });

  // Sort: Online users first, then most recently logged in / active, then never logged in
  presence.sort((a, b) => {
    if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
    const aTime = a.lastActiveAt
      ? new Date(a.lastActiveAt).getTime()
      : a.lastLoginAt
      ? new Date(a.lastLoginAt).getTime()
      : 0;
    const bTime = b.lastActiveAt
      ? new Date(b.lastActiveAt).getTime()
      : b.lastLoginAt
      ? new Date(b.lastLoginAt).getTime()
      : 0;
    return bTime - aTime;
  });

  return NextResponse.json({
    users: presence,
    onlineCount: presence.filter((u) => u.isOnline).length,
  });
}
