import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const VALID_STATUSES = ["OPEN", "IN_PROGRESS", "RESOLVED"];

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "ADMIN") {
    return NextResponse.json(
      { error: "เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถจัดการเรื่องร้องเรียนและผลประเมินได้" },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const existing = await prisma.feedbackEntry.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "ไม่พบรายการนี้" }, { status: 404 });
  }

  try {
    const body = await request.json();
    const updateData: {
      status?: string;
      adminReply?: string | null;
      repliedAt?: Date | null;
    } = {};

    if (typeof body.status === "string" && VALID_STATUSES.includes(body.status)) {
      updateData.status = body.status;
    }

    if (body.adminReply !== undefined) {
      const trimmed = String(body.adminReply || "").trim().slice(0, 3000);
      updateData.adminReply = trimmed || null;
      updateData.repliedAt = trimmed ? new Date() : null;
    }

    const updated = await prisma.feedbackEntry.update({
      where: { id },
      data: updateData,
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

    return NextResponse.json({
      entry: {
        ...updated,
        author: updated.isAnonymous ? null : updated.author,
        repliedAt: updated.repliedAt ? updated.repliedAt.toISOString() : null,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("Update feedback error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถอัปเดตสถานะได้" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "ADMIN") {
    return NextResponse.json(
      { error: "เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถลบรายการนี้ได้" },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const existing = await prisma.feedbackEntry.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "ไม่พบรายการนี้" }, { status: 404 });
  }

  await prisma.feedbackEntry.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
