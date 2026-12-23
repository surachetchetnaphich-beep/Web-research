import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  UserRole,
} from "@/lib/auth";
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  getClientIp,
  recordFailedLogin,
} from "@/lib/rate-limit";
import { PDPA_POLICY_VERSION } from "@/lib/pdpa";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const pdpaAccepted = body.pdpaAccepted === true;
    const pdpaVersion =
      typeof body.pdpaVersion === "string" && body.pdpaVersion.trim()
        ? body.pdpaVersion.trim().slice(0, 32)
        : PDPA_POLICY_VERSION;

    if (!email || !password) {
      return NextResponse.json(
        { error: "กรุณากรอกอีเมลและรหัสผ่านให้ครบถ้วน" },
        { status: 400 }
      );
    }

    if (!pdpaAccepted) {
      return NextResponse.json(
        {
          error:
            "กรุณาติ๊กยืนยันรับทราบประกาศความเป็นส่วนตัว (PDPA) ก่อนเข้าสู่ระบบ",
        },
        { status: 400 }
      );
    }

    const clientIp = getClientIp(request.headers);
    const rateCheck = checkLoginRateLimit(clientIp, email);
    if (!rateCheck.allowed) {
      const waitMinutes = Math.max(1, Math.ceil(rateCheck.retryAfterSeconds / 60));
      return NextResponse.json(
        {
          error: `กรอกรหัสผ่านผิดเกินจำนวนครั้งที่กำหนด เพื่อความปลอดภัยกรุณารออีกประมาณ ${waitMinutes} นาที แล้วลองใหม่อีกครั้ง`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rateCheck.retryAfterSeconds) },
        }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        thesis: {
          select: { id: true },
        },
      },
    });

    if (!user) {
      recordFailedLogin(clientIp, email);
      return NextResponse.json(
        { error: "อีเมลหรือรหัสผ่านไม่ถูกต้อง" },
        { status: 401 }
      );
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      const { remainingAttempts } = recordFailedLogin(clientIp, email);
      return NextResponse.json(
        {
          error:
            remainingAttempts > 0
              ? `อีเมลหรือรหัสผ่านไม่ถูกต้อง (ลองได้อีก ${remainingAttempts} ครั้ง)`
              : "อีเมลหรือรหัสผ่านไม่ถูกต้อง ระบบระงับการลองเข้าสู่ระบบชั่วคราว 15 นาทีเพื่อความปลอดภัย",
        },
        { status: 401 }
      );
    }

    clearLoginRateLimit(clientIp, email);

    const now = new Date();
    await prisma.user.update({
      where: { id: user.id },
      data: {
        loginCount: { increment: 1 },
        lastLoginAt: now,
        lastActiveAt: now,
        pdpaAcceptedAt: now,
        pdpaVersion,
      },
    });

    const sessionUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role as UserRole,
      studentCode: user.studentCode,
    };

    const token = await signSessionToken(sessionUser);

    const response = NextResponse.json({
      user: {
        ...sessionUser,
        department: user.department,
        thesisId: user.thesis?.id ?? null,
      },
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    return response;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "เกิดข้อผิดพลาดในการเข้าสู่ระบบ" },
      { status: 500 }
    );
  }
}
