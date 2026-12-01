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
  const [users, studentLoginTotals] = await Promise.all([
    prisma.user.findMany({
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
        loginCount: true,
        lastLoginAt: true,
        lastActiveAt: true,
      },
      orderBy: [{ lastActiveAt: "desc" }, { lastLoginAt: "desc" }, { name: "asc" }],
    }),
    // Aggregate numeric totals only (no student names) so Master's & Doctoral cumulative counts are visible together
    prisma.user.findMany({
      where: { role: "STUDENT" },
      select: {
        degreeLevel: true,
        loginCount: true,
      },
    }),
  ]);

  let masterTotalLogins = 0;
  let doctoralTotalLogins = 0;
  for (const s of studentLoginTotals) {
    if (s.degreeLevel === "DOCTORAL") {
      doctoralTotalLogins += s.loginCount;
    } else {
      masterTotalLogins += s.loginCount;
    }
  }

  const presence = users.map((u) => {
    const online = isUserOnline(u.lastActiveAt);
    return {
      id: u.id,
      name: u.name,
      role: u.role,
      degreeLevel: u.degreeLevel,
      studentCode: u.studentCode,
      loginCount: u.loginCount,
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
    cohortLoginStats: {
      masterTotalLogins,
      doctoralTotalLogins,
      combinedTotalLogins: masterTotalLogins + doctoralTotalLogins,
    },
  });
}
