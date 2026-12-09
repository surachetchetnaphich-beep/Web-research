import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getCurrentUser, isAdvisorOrAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";
import {
  applyChapterLinksPrivacy,
  applyPeerLinkPrivacy,
  calculateAverageProgress,
  clampPercentage,
  extractMilestoneState,
  extractThesisAdvisors,
  normalizeAdvisorIdLists,
  normalizeSafeHttpUrl,
  parseChapterLinks,
  parseChapterNotes,
} from "@/lib/thesis-utils";

const VALID_THESIS_STATUSES = [
  "ON_TRACK",
  "NEEDS_ATTENTION",
  "AT_RISK",
  "COMPLETED",
];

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
        ...(coAdvisorId
          ? {
              OR: [
                { coAdvisorId },
                { thesisAdvisors: { some: { userId: coAdvisorId, role: "CO" } } },
              ],
            }
          : {}),
        ...(advisorId
          ? {
              OR: [
                { advisorId },
                { thesisAdvisors: { some: { userId: advisorId, role: "MAIN" } } },
              ],
            }
          : {}),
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
            avatarUrl: true,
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
        thesisAdvisors: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                department: true,
              },
            },
          },
          orderBy: { createdAt: "asc" },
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

  const data = theses.map((t) => {
    const { thesisAdvisors, ...rest } = t;
    const adv = extractThesisAdvisors({
      advisor: t.advisor,
      coAdvisor: t.coAdvisor,
      thesisAdvisors,
    });
    return {
      ...applyPeerLinkPrivacy(rest, session, settings.allowPeerLinkSharing),
      advisor: adv.advisor,
      coAdvisor: adv.coAdvisor,
      advisors: adv.advisors,
      coAdvisors: adv.coAdvisors,
      milestoneState: extractMilestoneState(t),
      chapterNotes: parseChapterNotes(t.chapterNotes),
      chapterLinks: applyChapterLinksPrivacy(
        t.chapterLinks,
        t.studentId,
        session,
        settings.allowPeerLinkSharing
      ),
      averageProgress: calculateAverageProgress(t),
    };
  });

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
    const hasExplicitAdvisorIds =
      Array.isArray(body.advisorIds) || body.advisorId !== undefined;
    const normalizedAdvisors = normalizeAdvisorIdLists({
      advisorIds: body.advisorIds,
      coAdvisorIds: body.coAdvisorIds,
      advisorId: hasExplicitAdvisorIds
        ? body.advisorId
        : session.role === "ADVISOR"
        ? session.id
        : null,
      coAdvisorId: body.coAdvisorId,
    });
    const rawStatus = String(body.status || "ON_TRACK");
    const status = VALID_THESIS_STATUSES.includes(rawStatus)
      ? rawStatus
      : "ON_TRACK";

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

      const advisorLinks = [
        ...normalizedAdvisors.advisorIds.map((userId) => ({
          userId,
          role: "MAIN",
        })),
        ...normalizedAdvisors.coAdvisorIds.map((userId) => ({
          userId,
          role: "CO",
        })),
      ];

      const thesis = await tx.thesisProfile.create({
        data: {
          studentId: user.id,
          advisorId: normalizedAdvisors.primaryAdvisorId,
          coAdvisorId: normalizedAdvisors.primaryCoAdvisorId,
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
          ...(advisorLinks.length > 0
            ? {
                thesisAdvisors: {
                  create: advisorLinks,
                },
              }
            : {}),
        },
        include: {
          student: {
            select: {
              id: true,
              name: true,
              email: true,
              studentCode: true,
              department: true,
              avatarUrl: true,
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
          thesisAdvisors: {
            include: {
              user: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  department: true,
                },
              },
            },
            orderBy: { createdAt: "asc" },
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

    const { thesisAdvisors: createdLinks, ...createdRest } = created;
    const createdAdv = extractThesisAdvisors({
      advisor: created.advisor,
      coAdvisor: created.coAdvisor,
      thesisAdvisors: createdLinks,
    });

    return NextResponse.json(
      {
        thesis: {
          ...createdRest,
          advisor: createdAdv.advisor,
          coAdvisor: createdAdv.coAdvisor,
          advisors: createdAdv.advisors,
          coAdvisors: createdAdv.coAdvisors,
          milestoneState: extractMilestoneState(created),
          chapterNotes: parseChapterNotes(created.chapterNotes),
          chapterLinks: parseChapterLinks(created.chapterLinks),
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
