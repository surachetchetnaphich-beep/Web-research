import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const VALID_CATEGORIES = ["ANNOUNCEMENT", "FORM", "RESOURCE", "SCHEDULE"];
const VALID_TARGET_DEGREES = ["ALL", "MASTER", "DOCTORAL"];

function normalizeSafeUrl(raw: unknown): { url: string | null; error?: string } {
  if (raw === undefined || raw === null) return { url: null };
  const trimmed = String(raw).trim();
  if (!trimmed) return { url: null };

  const candidate =
    trimmed.startsWith("http://") || trimmed.startsWith("https://")
      ? trimmed
      : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { url: null, error: "URL ต้องขึ้นต้นด้วย http:// หรือ https:// เท่านั้น" };
    }
    return { url: parsed.toString() };
  } catch {
    return { url: null, error: "รูปแบบ URL ไม่ถูกต้อง กรุณาตรวจสอบลิงก์อีกครั้ง" };
  }
}

export async function GET() {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let whereClause: { targetDegree?: { in: string[] } } | undefined = undefined;
  if (session.role === "STUDENT") {
    const dbMe = await prisma.user.findUnique({
      where: { id: session.id },
      select: { degreeLevel: true },
    });
    const myDegree = dbMe?.degreeLevel || "MASTER";
    whereClause = { targetDegree: { in: ["ALL", myDegree] } };
  }

  const announcements = await prisma.announcement.findMany({
    where: whereClause,
    include: {
      author: {
        select: {
          id: true,
          name: true,
          role: true,
        },
      },
    },
    orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({ announcements });
}

export async function POST(request: NextRequest) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (
    session.role !== "ADMIN" &&
    session.role !== "ADVISOR" &&
    session.role !== "CO_ADVISOR"
  ) {
    return NextResponse.json(
      { error: "เฉพาะผู้ดูแลระบบและอาจารย์เท่านั้นที่สามารถโพสต์ข่าวสารและลิงก์ได้" },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const title = String(body.title || "").trim();
    const description = String(body.description || "").trim();
    const urlLabel = String(body.urlLabel || "").trim() || null;
    const category = VALID_CATEGORIES.includes(String(body.category))
      ? String(body.category)
      : "ANNOUNCEMENT";
    const targetDegree = VALID_TARGET_DEGREES.includes(String(body.targetDegree))
      ? String(body.targetDegree)
      : "ALL";
    const isPinned = Boolean(body.isPinned);

    if (!title) {
      return NextResponse.json(
        { error: "กรุณากรอกหัวข้อข่าวสารหรือชื่อลิงก์" },
        { status: 400 }
      );
    }

    const { url, error: urlError } = normalizeSafeUrl(body.url);
    if (urlError) {
      return NextResponse.json({ error: urlError }, { status: 400 });
    }

    const announcement = await prisma.announcement.create({
      data: {
        title,
        description,
        url,
        urlLabel,
        category,
        targetDegree,
        isPinned,
        authorId: session.id,
      },
      include: {
        author: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
      },
    });

    return NextResponse.json({ announcement }, { status: 201 });
  } catch (error) {
    console.error("Create announcement error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถบันทึกข่าวสารได้" },
      { status: 500 }
    );
  }
}
