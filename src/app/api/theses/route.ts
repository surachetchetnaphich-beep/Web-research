import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getCurrentUser, isAdvisorOrAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";
import {
  applyPeerLinkPrivacy,
  calculateAverageProgress,
  clampPercentage,
  extractMilestoneState,
  normalizeSafeHttpUrl,
  parseChapterNotes,
} from "@/lib/thesis-utils";

export async function GET(request: NextRequest) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const coAdvisorId = searchParams.get("coAdvisorId");
  const advisorId = searchParams.get("advisorId");
  const degreeFilterParam = searchParams.get("degreeLevel");

  let enforcedDegreeLevel: string | undefined =
    degreeFilterParam === "MASTER" || degreeFilterParam === "DOCTORAL"
      ? degreeFilterParam
      : undefined;

  if (session.role === "STUDENT") {
    const dbMe = await prisma.user.findUnique({
      where: { id: session.id },
      select: { degreeLevel: true },
    });
    enforcedDegreeLevel = dbMe?.degreeLevel || "MASTER";
  }

  const [theses, settings] = await Promise.all([
    prisma.thesisProfile.findMany({
      where: {
        ...(coAdvisorId ? { coAdvisorId } : {}),
        ...(advisorId ? { advisorId } : {}),
        ...(enforcedDegreeLevel ? { degreeLevel: enforcedDegreeLevel } : {}),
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
        advisor: {
          select: {
            id: true,
            name: true,
            email: true,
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
    }),
    getSiteSettings(),
  ]);

  const data = theses.map((t) => ({
    ...applyPeerLinkPrivacy(t, session, settings.allowPeerLinkSharing),
    milestoneState: extractMilestoneState(t),
    chapterNotes: parseChapterNotes(t.chapterNotes),
    averageProgress: calculateAverageProgress(t),
  }));

  return NextResponse.json({ theses: data });
}

export async function POST(request: NextRequest) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAdvisorOrAdmin(session.role)) {
    return NextResponse.json(
      { error: "เฉพาะผู้ดูแลระบบหรืออาจารย์ที่ปรึกษาหลักเท่านั้นที่สามารถเพิ่มนักศึกษาได้" },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "password123").trim();
    const studentCode = String(body.studentCode || "").trim();
    const degreeLevel =
      body.degreeLevel === "DOCTORAL" ? "DOCTORAL" : "MASTER";
    const titleTh = String(body.titleTh || "").trim();
    const titleEn = body.titleEn ? String(body.titleEn).trim() : null;
    const researchArea = String(body.researchArea || "เทคโนโลยีสารสนเทศ").trim();
    const ideaSummary = String(body.ideaSummary || "").trim();
    const methodology = String(body.methodology || "").trim();
    const nextAction = String(body.nextAction || "").trim();
    const nextMeetingAt =
      body.nextMeetingAt && !Number.isNaN(new Date(body.nextMeetingAt).getTime())
        ? new Date(body.nextMeetingAt)
        : null;
    const nextMeetingType =
      body.nextMeetingType === "IN_CLASS" || body.nextMeetingType === "ONLINE"
        ? String(body.nextMeetingType)
        : null;
    const nextMeetingLocation = body.nextMeetingLocation
      ? String(body.nextMeetingLocation).trim()
      : null;
    const advisorId = body.advisorId
      ? String(body.advisorId)
      : session.role === "ADVISOR"
      ? session.id
      : null;
    const coAdvisorId = body.coAdvisorId ? String(body.coAdvisorId) : null;
    const status = String(body.status || "ON_TRACK");

    if (!name || !email || !titleTh || !ideaSummary || !methodology) {
      return NextResponse.json(
        { error: "กรุณากรอกข้อมูลสำคัญให้ครบ (ชื่อ, อีเมล, หัวข้อวิจัย, ไอเดีย, ระเบียบวิธีวิจัย)" },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร" },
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

    const manuscript = normalizeSafeHttpUrl(body.manuscriptUrl);
    const slides = normalizeSafeHttpUrl(body.slidesUrl);
    const repository = normalizeSafeHttpUrl(body.repositoryUrl);
    if (manuscript.error || slides.error || repository.error) {
      return NextResponse.json(
        { error: manuscript.error || slides.error || repository.error },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name,
          email,
          passwordHash,
          role: "STUDENT",
          degreeLevel,
          studentCode: studentCode || null,
        },
      });

      const thesis = await tx.thesisProfile.create({
        data: {
          studentId: user.id,
          advisorId: advisorId || null,
          coAdvisorId: coAdvisorId || null,
          degreeLevel,
          titleTh,
          titleEn,
          researchArea,
          ideaSummary,
          methodology,
          manuscriptUrl: manuscript.url,
          slidesUrl: slides.url,
          repositoryUrl: repository.url,
          shareLinksWithPeers: Boolean(body.shareLinksWithPeers),
          chapter1: clampPercentage(body.chapter1 ?? 0),
          chapter2: clampPercentage(body.chapter2 ?? 0),
          chapter3: clampPercentage(body.chapter3 ?? 0),
          chapter4: clampPercentage(body.chapter4 ?? 0),
          chapter5: clampPercentage(body.chapter5 ?? 0),
          nextAction,
          nextMeetingAt,
          nextMeetingType: nextMeetingAt ? nextMeetingType || "IN_CLASS" : nextMeetingType,
          nextMeetingLocation,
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
          advisor: {
            select: {
              id: true,
              name: true,
              email: true,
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
          meetingNotes: {
            include: {
              author: { select: { id: true, name: true, role: true } },
            },
            orderBy: { meetingDate: "desc" },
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
          milestoneState: extractMilestoneState(created),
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
