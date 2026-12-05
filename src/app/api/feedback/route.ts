import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const VALID_ISSUE_CATEGORIES = [
  "RESEARCH",
  "COORDINATION",
  "WELLBEING",
  "SYSTEM_BUG",
  "COMPLAINT",
];

function clampStar(val: unknown): number | null {
  const n = Number(val);
  if (!Number.isInteger(n) || n < 1 || n > 5) return null;
  return n;
}

export async function GET() {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const isAdmin = session.role === "ADMIN";

  // Strict confidentiality:
  // - Only ADMIN can view all evaluations & research complaints
  // - Non-admin users can ONLY view their own non-anonymous submissions
  const rows = await prisma.feedbackEntry.findMany({
    where: isAdmin ? undefined : { authorId: session.id },
    include: {
      author: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          studentCode: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: isAdmin ? 300 : 50,
  });

  const entries = rows.map((r) => ({
    ...r,
    author: r.isAnonymous ? null : r.author,
    repliedAt: r.repliedAt ? r.repliedAt.toISOString() : null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }));

  return NextResponse.json({ entries });
}

export async function POST(request: NextRequest) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const type = body.type === "EVALUATION" ? "EVALUATION" : "ISSUE";
    const isAnonymous = Boolean(body.isAnonymous);

    const dbUser = await prisma.user.findUnique({
      where: { id: session.id },
      select: { id: true, role: true, degreeLevel: true },
    });
    if (!dbUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const degreeLevel =
      dbUser.role === "STUDENT"
        ? dbUser.degreeLevel === "DOCTORAL"
          ? "DOCTORAL"
          : "MASTER"
        : null;

    if (type === "EVALUATION") {
      const ratingUsability = clampStar(body.ratingUsability);
      const ratingTracking = clampStar(body.ratingTracking);
      const ratingOverall = clampStar(body.ratingOverall);
      const message = String(body.message || "").trim().slice(0, 3000);

      if (!ratingUsability || !ratingTracking || !ratingOverall) {
        return NextResponse.json(
          { error: "กรุณาให้คะแนนดาว (1–5 ดาว) ให้ครบทั้ง 3 หัวข้อ" },
          { status: 400 }
        );
      }

      const created = await prisma.feedbackEntry.create({
        data: {
          type: "EVALUATION",
          category: "GENERAL",
          title: "แบบประเมินความพึงพอใจระบบ",
          message,
          ratingUsability,
          ratingTracking,
          ratingOverall,
          isAnonymous,
          // True DB-level anonymity: do not store authorId when anonymous
          authorId: isAnonymous ? null : dbUser.id,
          senderRole: dbUser.role,
          degreeLevel,
          status: "RESOLVED",
        },
        include: {
          author: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              studentCode: true,
            },
          },
        },
      });

      return NextResponse.json(
        {
          entry: {
            ...created,
            author: created.isAnonymous ? null : created.author,
            repliedAt: null,
            createdAt: created.createdAt.toISOString(),
            updatedAt: created.updatedAt.toISOString(),
          },
        },
        { status: 201 }
      );
    }

    // Type: ISSUE / COMPLAINT
    const category = VALID_ISSUE_CATEGORIES.includes(String(body.category))
      ? String(body.category)
      : "RESEARCH";
    const title = String(body.title || "").trim().slice(0, 200);
    const message = String(body.message || "").trim().slice(0, 4000);

    if (!title || !message) {
      return NextResponse.json(
        { error: "กรุณากรอกหัวข้อเรื่องและรายละเอียดปัญหาให้ครบถ้วน" },
        { status: 400 }
      );
    }

    const created = await prisma.feedbackEntry.create({
      data: {
        type: "ISSUE",
        category,
        title,
        message,
        isAnonymous,
        authorId: isAnonymous ? null : dbUser.id,
        senderRole: dbUser.role,
        degreeLevel,
        status: "OPEN",
      },
      include: {
        author: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            studentCode: true,
          },
        },
      },
    });

    return NextResponse.json(
      {
        entry: {
          ...created,
          author: created.isAnonymous ? null : created.author,
          repliedAt: null,
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create feedback error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถส่งข้อมูลได้ กรุณาลองใหม่อีกครั้ง" },
      { status: 500 }
    );
  }
}
