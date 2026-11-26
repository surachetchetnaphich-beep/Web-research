import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  calculateAverageProgress,
  clampPercentage,
} from "@/lib/thesis-utils";

export async function GET(request: NextRequest) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const coAdvisorId = searchParams.get("coAdvisorId");

  const theses = await prisma.thesisProfile.findMany({
    where: coAdvisorId ? { coAdvisorId } : undefined,
    include: {
      student: {
        select: {
          id: true,
          name: true,
          email: true,
          studentCode: true,
          department: true,
        },
      },
      coAdvisor: {
        select: {
          id: true,
          name: true,
          email: true,
          department: true,
        },
      },
      _count: {
        select: {
          comments: true,
          meetingNotes: true,
        },
      },
    },
    orderBy: [{ lastAdvisorUpdate: "desc" }],
  });

  const data = theses.map((t) => ({
    ...t,
    averageProgress: calculateAverageProgress(t),
  }));

  return NextResponse.json({ theses: data });
}

export async function POST(request: NextRequest) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "ADVISOR") {
    return NextResponse.json(
      { error: "เฉพาะอาจารย์ที่ปรึกษาหลักเท่านั้นที่สามารถเพิ่มนักศึกษาได้" },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "password123").trim();
    const studentCode = String(body.studentCode || "").trim();
    const titleTh = String(body.titleTh || "").trim();
    const titleEn = body.titleEn ? String(body.titleEn).trim() : null;
    const researchArea = String(body.researchArea || "เทคโนโลยีสารสนเทศ").trim();
    const ideaSummary = String(body.ideaSummary || "").trim();
    const methodology = String(body.methodology || "").trim();
    const nextAction = String(body.nextAction || "").trim();
    const coAdvisorId = body.coAdvisorId ? String(body.coAdvisorId) : null;
    const status = String(body.status || "ON_TRACK");

    if (!name || !email || !titleTh || !ideaSummary || !methodology) {
      return NextResponse.json(
        { error: "กรุณากรอกข้อมูลสำคัญให้ครบ (ชื่อ, อีเมล, หัวข้อวิจัย, ไอเดีย, ระเบียบวิธีวิจัย)" },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "อีเมลนี้มีอยู่ในระบบแล้ว กรุณาใช้อีเมลอื่น" },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password || "password123", 10);

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name,
          email,
          passwordHash,
          role: "STUDENT",
          studentCode: studentCode || null,
        },
      });

      const thesis = await tx.thesisProfile.create({
        data: {
          studentId: user.id,
          coAdvisorId: coAdvisorId || null,
          titleTh,
          titleEn,
          researchArea,
          ideaSummary,
          methodology,
          chapter1: clampPercentage(body.chapter1 ?? 0),
          chapter2: clampPercentage(body.chapter2 ?? 0),
          chapter3: clampPercentage(body.chapter3 ?? 0),
          chapter4: clampPercentage(body.chapter4 ?? 0),
          chapter5: clampPercentage(body.chapter5 ?? 0),
          nextAction,
          status,
          lastAdvisorUpdate: new Date(),
        },
        include: {
          student: {
            select: {
              id: true,
              name: true,
              email: true,
              studentCode: true,
              department: true,
            },
          },
          coAdvisor: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          _count: {
            select: { comments: true, meetingNotes: true },
          },
        },
      });

      return thesis;
    });

    return NextResponse.json(
      {
        thesis: {
          ...created,
          averageProgress: calculateAverageProgress(created),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create thesis error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถเพิ่มนักศึกษาได้ กรุณาลองใหม่อีกครั้ง" },
      { status: 500 }
    );
  }
}
