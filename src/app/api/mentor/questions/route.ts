import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";
import { getMentorDirectory } from "@/lib/mentor-server";
import { isValidMentorChapter } from "@/lib/mentor-utils";
import { calculateAverageProgress } from "@/lib/thesis-utils";
import type { DegreeLevel, MentorQuestionItem } from "@/types/thesis";

export async function GET(request: NextRequest) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const settings = await getSiteSettings();
  const threshold = settings.mentorThresholdPercent;
  const isStudent = session.role === "STUDENT";

  let degreeFilter: DegreeLevel | undefined;
  if (isStudent) {
    const dbMe = await prisma.user.findUnique({
      where: { id: session.id },
      select: { degreeLevel: true },
    });
    degreeFilter = dbMe?.degreeLevel === "DOCTORAL" ? "DOCTORAL" : "MASTER";
  } else {
    const param = request.nextUrl.searchParams.get("degreeLevel");
    if (param === "MASTER" || param === "DOCTORAL") {
      degreeFilter = param;
    }
  }

  const [directory, rawQuestions] = await Promise.all([
    getMentorDirectory(threshold, degreeFilter),
    prisma.mentorQuestion.findMany({
      where: degreeFilter ? { degreeLevel: degreeFilter } : undefined,
      include: {
        asker: {
          select: {
            id: true,
            name: true,
            studentCode: true,
            degreeLevel: true,
            thesis: {
              select: {
                id: true,
                chapter1: true,
                chapter2: true,
                chapter3: true,
                chapter4: true,
                chapter5: true,
              },
            },
          },
        },
        targetMentor: {
          select: {
            id: true,
            name: true,
            studentCode: true,
          },
        },
        answers: {
          include: {
            mentor: {
              select: {
                id: true,
                name: true,
                studentCode: true,
                degreeLevel: true,
                thesis: {
                  select: {
                    id: true,
                    chapter1: true,
                    chapter2: true,
                    chapter3: true,
                    chapter4: true,
                    chapter5: true,
                  },
                },
              },
            },
          },
          orderBy: [{ isBest: "desc" }, { createdAt: "asc" }],
        },
      },
      orderBy: [{ createdAt: "desc" }],
      take: 100,
    }),
  ]);

  const questions: MentorQuestionItem[] = rawQuestions.map((q) => ({
    id: q.id,
    askerId: q.askerId,
    targetMentorId: q.targetMentorId,
    degreeLevel: (q.degreeLevel === "DOCTORAL"
      ? "DOCTORAL"
      : "MASTER") as DegreeLevel,
    chapter: q.chapter,
    title: q.title,
    content: q.content,
    status: q.status === "RESOLVED" ? "RESOLVED" : "OPEN",
    bestAnswerId: q.bestAnswerId,
    createdAt: q.createdAt.toISOString(),
    updatedAt: q.updatedAt.toISOString(),
    asker: {
      id: q.asker.id,
      name: q.asker.name,
      studentCode: q.asker.studentCode,
      degreeLevel: (q.asker.degreeLevel === "DOCTORAL"
        ? "DOCTORAL"
        : "MASTER") as DegreeLevel,
      thesisId: q.asker.thesis?.id ?? null,
      averageProgress: q.asker.thesis
        ? calculateAverageProgress(q.asker.thesis)
        : 0,
    },
    targetMentor: q.targetMentor,
    answers: q.answers.map((a) => {
      const mInfo = directory.byStudentId.get(a.mentorId);
      const mAvg = a.mentor.thesis ? calculateAverageProgress(a.mentor.thesis) : 0;
      return {
        id: a.id,
        questionId: a.questionId,
        mentorId: a.mentorId,
        content: a.content,
        isBest: a.isBest,
        createdAt: a.createdAt.toISOString(),
        updatedAt: a.updatedAt.toISOString(),
        mentor: {
          id: a.mentor.id,
          name: a.mentor.name,
          studentCode: a.mentor.studentCode,
          degreeLevel: (a.mentor.degreeLevel === "DOCTORAL"
            ? "DOCTORAL"
            : "MASTER") as DegreeLevel,
          thesisId: a.mentor.thesis?.id ?? null,
          averageProgress: mAvg,
          isMentor: mInfo?.isMentor ?? mAvg >= threshold,
          isBestMentor: mInfo?.isBestMentor ?? false,
          bestAnswerCount: mInfo?.bestAnswerCount ?? 0,
        },
      };
    }),
  }));

  return NextResponse.json({
    thresholdPercent: threshold,
    mentors: directory.mentors,
    questions,
  });
}

export async function POST(request: NextRequest) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "STUDENT") {
    return NextResponse.json(
      { error: "ช่องทางขอคำแนะนำจาก Mentor เปิดเฉพาะสำหรับนักศึกษาเท่านั้น" },
      { status: 403 }
    );
  }

  try {
    const [settings, myUser] = await Promise.all([
      getSiteSettings(),
      prisma.user.findUnique({
        where: { id: session.id },
        select: {
          id: true,
          name: true,
          studentCode: true,
          degreeLevel: true,
          thesis: {
            select: {
              id: true,
              degreeLevel: true,
              chapter1: true,
              chapter2: true,
              chapter3: true,
              chapter4: true,
              chapter5: true,
            },
          },
        },
      }),
    ]);

    if (!myUser || !myUser.thesis) {
      return NextResponse.json(
        { error: "ไม่พบข้อมูลวิทยานิพนธ์ของคุณในระบบ" },
        { status: 404 }
      );
    }

    const threshold = settings.mentorThresholdPercent;
    const myAvg = calculateAverageProgress(myUser.thesis);
    if (myAvg >= threshold) {
      return NextResponse.json(
        {
          error: `ความคืบหน้าของคุณอยู่ที่ ${myAvg}% (ผ่านเกณฑ์ Mentor ≥ ${threshold}% แล้ว) คุณสามารถช่วยตอบให้คำแนะนำเพื่อนที่มีความคืบหน้าน้อยกว่า ${threshold}% ได้เลย`,
        },
        { status: 403 }
      );
    }

    const myDegree: DegreeLevel =
      myUser.thesis.degreeLevel === "DOCTORAL" ? "DOCTORAL" : "MASTER";

    const body = await request.json();
    const title = String(body.title || "").trim().slice(0, 200);
    const content = String(body.content || "").trim().slice(0, 4000);
    const chapter = isValidMentorChapter(body.chapter)
      ? String(body.chapter)
      : "GENERAL";
    const rawTargetId =
      typeof body.targetMentorId === "string" ? body.targetMentorId.trim() : "";

    if (!title || !content) {
      return NextResponse.json(
        { error: "กรุณากรอกหัวข้อคำถามและรายละเอียดประเด็นที่ต้องการขอคำแนะนำ" },
        { status: 400 }
      );
    }

    let validTargetMentorId: string | null = null;
    if (rawTargetId) {
      const targetThesis = await prisma.thesisProfile.findUnique({
        where: { studentId: rawTargetId },
        select: {
          studentId: true,
          degreeLevel: true,
          chapter1: true,
          chapter2: true,
          chapter3: true,
          chapter4: true,
          chapter5: true,
        },
      });
      if (
        !targetThesis ||
        targetThesis.studentId === session.id ||
        targetThesis.degreeLevel !== myDegree ||
        calculateAverageProgress(targetThesis) < threshold
      ) {
        return NextResponse.json(
          { error: "ไม่พบ Mentor ที่เลือก หรือนักศึกษาท่านนี้ยังไม่ผ่านเกณฑ์ Mentor ในระดับหลักสูตรเดียวกัน" },
          { status: 400 }
        );
      }
      validTargetMentorId = targetThesis.studentId;
    }

    const created = await prisma.mentorQuestion.create({
      data: {
        askerId: session.id,
        targetMentorId: validTargetMentorId,
        degreeLevel: myDegree,
        chapter,
        title,
        content,
        status: "OPEN",
      },
      include: {
        targetMentor: {
          select: { id: true, name: true, studentCode: true },
        },
      },
    });

    const question: MentorQuestionItem = {
      id: created.id,
      askerId: created.askerId,
      targetMentorId: created.targetMentorId,
      degreeLevel: myDegree,
      chapter: created.chapter,
      title: created.title,
      content: created.content,
      status: "OPEN",
      bestAnswerId: null,
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString(),
      asker: {
        id: myUser.id,
        name: myUser.name,
        studentCode: myUser.studentCode,
        degreeLevel: myDegree,
        thesisId: myUser.thesis.id,
        averageProgress: myAvg,
      },
      targetMentor: created.targetMentor,
      answers: [],
    };

    return NextResponse.json({ question }, { status: 201 });
  } catch (error) {
    console.error("Create mentor question error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถส่งคำขอคำแนะนำได้ กรุณาลองใหม่อีกครั้ง" },
      { status: 500 }
    );
  }
}
