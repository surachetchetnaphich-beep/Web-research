import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const VALID_ROLES = ["ADMIN", "ADVISOR", "CO_ADVISOR", "STUDENT"];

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
      { error: "เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถแก้ไขสิทธิ์ผู้ใช้ได้" },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "ไม่พบบัญชีผู้ใช้" }, { status: 404 });
  }

  try {
    const body = await request.json();
    const updateData: {
      name?: string;
      email?: string;
      role?: string;
      degreeLevel?: string;
      department?: string;
      studentCode?: string | null;
      passwordHash?: string;
    } = {};

    if (typeof body.name === "string" && body.name.trim()) {
      updateData.name = body.name.trim();
    }
    if (
      typeof body.email === "string" &&
      body.email.trim().toLowerCase() !== existing.email
    ) {
      const normalized = body.email.trim().toLowerCase();
      const dup = await prisma.user.findUnique({ where: { email: normalized } });
      if (dup) {
        return NextResponse.json(
          { error: "อีเมลนี้ถูกใช้งานแล้ว" },
          { status: 409 }
        );
      }
      updateData.email = normalized;
    }
    if (typeof body.role === "string" && VALID_ROLES.includes(body.role)) {
      if (existing.id === session.id && body.role !== "ADMIN") {
        return NextResponse.json(
          { error: "ไม่สามารถลดสิทธิ์บัญชี Admin ที่กำลังใช้งานอยู่ได้" },
          { status: 400 }
        );
      }
      updateData.role = body.role;
    }
    if (body.degreeLevel === "MASTER" || body.degreeLevel === "DOCTORAL") {
      updateData.degreeLevel = body.degreeLevel;
    }
    if (typeof body.department === "string") {
      updateData.department = body.department.trim();
    }
    if (body.studentCode !== undefined) {
      updateData.studentCode = String(body.studentCode || "").trim() || null;
    }
    if (typeof body.password === "string" && body.password.trim().length >= 6) {
      updateData.passwordHash = await bcrypt.hash(body.password.trim(), 10);
    }

    const user = await prisma.$transaction(async (tx) => {
      const updatedUser = await tx.user.update({
        where: { id },
        data: updateData,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          degreeLevel: true,
          department: true,
          studentCode: true,
          createdAt: true,
        },
      });

      // Keep ThesisProfile.degreeLevel strictly synced when Admin changes a student's degreeLevel
      if (updateData.degreeLevel) {
        await tx.thesisProfile.updateMany({
          where: { studentId: id },
          data: { degreeLevel: updateData.degreeLevel },
        });
      }

      return updatedUser;
    });

    return NextResponse.json({ user });
  } catch (error) {
    console.error("Update user error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถอัปเดตบัญชีผู้ใช้ได้" },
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
      { error: "เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถลบบัญชีผู้ใช้ได้" },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  if (id === session.id) {
    return NextResponse.json(
      { error: "ไม่สามารถลบบัญชีที่กำลังใช้งานอยู่ได้" },
      { status: 400 }
    );
  }

  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "ไม่พบบัญชีผู้ใช้" }, { status: 404 });
  }

  await prisma.user.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
