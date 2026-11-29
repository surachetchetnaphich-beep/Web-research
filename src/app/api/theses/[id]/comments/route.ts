import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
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
      { error: "เฉพาะอาจารย์ที่ปรึกษา อาจารย์ที่ปรึกษาร่วม หรือผู้ดูแลระบบเท่านั้นที่สามารถเพิ่มข้อเสนอแนะได้" },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const thesis = await prisma.thesisProfile.findUnique({ where: { id } });
  if (!thesis) {
    return NextResponse.json(
      { error: "ไม่พบข้อมูลวิทยานิพนธ์" },
      { status: 404 }
    );
  }

  try {
    const body = await request.json();
    const content = String(body.content || "").trim();
    const category = String(body.category || "FEEDBACK");

    if (!content) {
      return NextResponse.json(
        { error: "กรุณากรอกข้อความข้อเสนอแนะ" },
        { status: 400 }
      );
    }

    const comment = await prisma.comment.create({
      data: {
        thesisId: id,
        authorId: session.id,
        content,
        category,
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

    return NextResponse.json({ comment }, { status: 201 });
  } catch (error) {
    console.error("Create comment error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถบันทึกข้อเสนอแนะได้" },
      { status: 500 }
    );
  }
}
