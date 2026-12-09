import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      degreeLevel: true,
      studentCode: true,
      department: true,
      avatarUrl: true,
      thesis: {
        select: { id: true },
      },
    },
  });

  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      degreeLevel: user.degreeLevel === "DOCTORAL" ? "DOCTORAL" : "MASTER",
      studentCode: user.studentCode,
      department: user.department,
      avatarUrl: user.avatarUrl ?? null,
      thesisId: user.thesis?.id ?? null,
    },
  });
}
