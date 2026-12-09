import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import {
  getCurrentUser,
  SESSION_COOKIE_NAME,
  signSessionToken,
  UserRole,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { validateAvatarDataUrl } from "@/lib/avatar-utils";

export async function PATCH(request: NextRequest) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const user = await prisma.user.findUnique({ where: { id: session.id } });
    if (!user) {
      return NextResponse.json({ error: "ไม่พบบัญชีผู้ใช้" }, { status: 404 });
    }

    const updateData: {
      name?: string;
      email?: string;
      department?: string;
      avatarUrl?: string | null;
      passwordHash?: string;
    } = {};

    if (typeof body.name === "string" && body.name.trim()) {
      updateData.name = body.name.trim();
    }

    if (
      typeof body.email === "string" &&
      body.email.trim().toLowerCase() !== user.email
    ) {
      const normalized = body.email.trim().toLowerCase();
      if (!normalized.includes("@")) {
        return NextResponse.json(
          { error: "รูปแบบอีเมลไม่ถูกต้อง" },
          { status: 400 }
        );
      }
      const dup = await prisma.user.findUnique({
        where: { email: normalized },
      });
      if (dup) {
        return NextResponse.json(
          { error: "อีเมลนี้ถูกใช้งานแล้วในระบบ" },
          { status: 409 }
        );
      }
      updateData.email = normalized;
    }

    if (typeof body.department === "string") {
      updateData.department = body.department.trim();
    }

    if ("avatarUrl" in body) {
      const { avatarUrl, error: avatarError } = validateAvatarDataUrl(
        body.avatarUrl
      );
      if (avatarError) {
        return NextResponse.json({ error: avatarError }, { status: 400 });
      }
      updateData.avatarUrl = avatarUrl;
    }

    if (typeof body.newPassword === "string" && body.newPassword.length > 0) {
      if (body.newPassword.length < 6) {
        return NextResponse.json(
          { error: "รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร" },
          { status: 400 }
        );
      }
      const currentPassword = String(body.currentPassword || "");
      const valid = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!valid) {
        return NextResponse.json(
          { error: "รหัสผ่านปัจจุบันไม่ถูกต้อง" },
          { status: 400 }
        );
      }
      updateData.passwordHash = await bcrypt.hash(body.newPassword, 10);
    }

    const updated = await prisma.user.update({
      where: { id: session.id },
      data: updateData,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        studentCode: true,
        department: true,
        avatarUrl: true,
      },
    });

    const token = await signSessionToken({
      id: updated.id,
      email: updated.email,
      name: updated.name,
      role: updated.role as UserRole,
      studentCode: updated.studentCode,
    });

    const response = NextResponse.json({ user: updated });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    console.error("Account update error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถบันทึกการตั้งค่าบัญชีได้" },
      { status: 500 }
    );
  }
}
