import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const VALID_CHAPTERS = [
  "GENERAL",
  "chapter1",
  "chapter2",
  "chapter3",
  "chapter4",
  "chapter5",
];

function serializeTask(t: {
  id: string;
  thesisId: string;
  chapter: string;
  title: string;
  note: string;
  status: string;
  dueDate: Date | null;
  completedAt: Date | null;
  verifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy: { id: string; name: string; role: string };
  verifiedBy: { id: string; name: string; role: string } | null;
}) {
  return {
    id: t.id,
    thesisId: t.thesisId,
    chapter: t.chapter,
    title: t.title,
    note: t.note,
    status: t.status,
    dueDate: t.dueDate ? t.dueDate.toISOString() : null,
    completedAt: t.completedAt ? t.completedAt.toISOString() : null,
    verifiedAt: t.verifiedAt ? t.verifiedAt.toISOString() : null,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    createdBy: t.createdBy,
    verifiedBy: t.verifiedBy,
  };
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const thesis = await prisma.thesisProfile.findUnique({
    where: { id },
    select: { id: true, studentId: true, degreeLevel: true },
  });
  if (!thesis) {
    return NextResponse.json({ error: "ไม่พบข้อมูลวิทยานิพนธ์" }, { status: 404 });
  }

  if (session.role === "STUDENT") {
    const me = await prisma.user.findUnique({
      where: { id: session.id },
      select: { degreeLevel: true },
    });
    if ((me?.degreeLevel || "MASTER") !== thesis.degreeLevel) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const tasks = await prisma.revisionTask.findMany({
    where: { thesisId: id },
    include: {
      createdBy: { select: { id: true, name: true, role: true } },
      verifiedBy: { select: { id: true, name: true, role: true } },
    },
    orderBy: [{ createdAt: "desc" }],
  });

  return NextResponse.json({ tasks: tasks.map(serializeTask) });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const thesis = await prisma.thesisProfile.findUnique({
    where: { id },
    select: {
      id: true,
      studentId: true,
      advisorId: true,
      coAdvisorId: true,
      thesisAdvisors: { select: { userId: true } },
    },
  });
  if (!thesis) {
    return NextResponse.json({ error: "ไม่พบข้อมูลวิทยานิพนธ์" }, { status: 404 });
  }

  const isOwnerStudent =
    session.role === "STUDENT" && thesis.studentId === session.id;
  const isAdminOrAdvisor =
    session.role === "ADMIN" || session.role === "ADVISOR";
  const isSupervisedCoAdvisor =
    session.role === "CO_ADVISOR" &&
    (thesis.coAdvisorId === session.id ||
      thesis.advisorId === session.id ||
      thesis.thesisAdvisors.some((ta) => ta.userId === session.id));

  if (!isOwnerStudent && !isAdminOrAdvisor && !isSupervisedCoAdvisor) {
    return NextResponse.json(
      { error: "คุณไม่มีสิทธิ์เพิ่มรายการแก้ไขในวิทยานิพนธ์นี้" },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const title = String(body.title || "").trim().slice(0, 240);
    const note = String(body.note || "").trim().slice(0, 1000);
    const chapter = VALID_CHAPTERS.includes(String(body.chapter))
      ? String(body.chapter)
      : "GENERAL";

    let dueDate: Date | null = null;
    if (body.dueDate) {
      const parsed = new Date(String(body.dueDate));
      if (!Number.isNaN(parsed.getTime())) {
        dueDate = parsed;
      }
    }

    if (!title) {
      return NextResponse.json(
        { error: "กรุณากรอกรายละเอียดรายการที่ต้องแก้ไข" },
        { status: 400 }
      );
    }

    const created = await prisma.revisionTask.create({
      data: {
        thesisId: id,
        chapter,
        title,
        note,
        status: "TODO",
        dueDate,
        createdById: session.id,
      },
      include: {
        createdBy: { select: { id: true, name: true, role: true } },
        verifiedBy: { select: { id: true, name: true, role: true } },
      },
    });

    return NextResponse.json(
      { task: serializeTask(created) },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create revision task error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถสร้างรายการแก้ไขได้" },
      { status: 500 }
    );
  }
}
