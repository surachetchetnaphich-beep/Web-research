import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const VALID_ROLES = ["ADMIN", "ADVISOR", "CO_ADVISOR", "STUDENT"];

export async function GET(request: NextRequest) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const roleFilter = searchParams.get("role");

  // Non-admins may only query basic faculty lists (ADVISOR / CO_ADVISOR) for dropdowns
  if (session.role !== "ADMIN") {
    if (roleFilter === "CO_ADVISOR" || roleFilter === "ADVISOR") {
      const faculty = await prisma.user.findMany({
        where: { role: roleFilter },
        select: {
          id: true,
          name: true,
          email: true,
          department: true,
          role: true,
        },
        orderBy: { name: "asc" },
      });
      return NextResponse.json({ users: faculty });
    }
    return NextResponse.json(
      { error: "เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถดูรายชื่อผู้ใช้ทั้งหมดได้" },
      { status: 403 }
    );
  }

  const users = await prisma.user.findMany({
    where: roleFilter ? { role: roleFilter } : undefined,
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      degreeLevel: true,
      studentCode: true,
      department: true,
      lastLoginAt: true,
      lastActiveAt: true,
      createdAt: true,
      thesis: {
        select: {
          id: true,
          titleTh: true,
        },
      },
      thesisAdvisorAssignments: {
        select: { role: true },
      },
      _count: {
        select: {
          advisedTheses: true,
          coAdvisedTheses: true,
          comments: true,
        },
      },
    },
    orderBy: [{ role: "asc" }, { name: "asc" }],
  });

  const mappedUsers = users.map((u) => {
    const { thesisAdvisorAssignments, ...rest } = u;
    const mainCount = thesisAdvisorAssignments.filter((a) => a.role === "MAIN").length;
    const coCount = thesisAdvisorAssignments.filter((a) => a.role === "CO").length;
    return {
      ...rest,
      _count: {
        ...u._count,
        advisedTheses: Math.max(mainCount, u._count.advisedTheses),
        coAdvisedTheses: Math.max(coCount, u._count.coAdvisedTheses),
      },
    };
  });

  return NextResponse.json({ users: mappedUsers });
}

export async function POST(request: NextRequest) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "ADMIN") {
    return NextResponse.json(
      { error: "เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถสร้างบัญชีผู้ใช้ได้" },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "").trim();
    const role = String(body.role || "ADVISOR");
    const degreeLevel =
      body.degreeLevel === "DOCTORAL" ? "DOCTORAL" : "MASTER";
    const department = String(body.department || "").trim();
    const studentCode = body.studentCode ? String(body.studentCode).trim() : null;

    if (!name || !email || password.length < 6) {
      return NextResponse.json(
        { error: "กรุณากรอกชื่อ อีเมล และรหัสผ่านอย่างน้อย 6 ตัวอักษร" },
        { status: 400 }
      );
    }

    if (!VALID_ROLES.includes(role)) {
      return NextResponse.json({ error: "สิทธิ์ผู้ใช้ไม่ถูกต้อง" }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "อีเมลนี้มีอยู่ในระบบแล้ว" },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role,
        degreeLevel,
        department: department || "ภาควิชาวิทยาการคอมพิวเตอร์และเทคโนโลยีสารสนเทศ",
        studentCode,
      },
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

    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    console.error("Create user error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถสร้างบัญชีผู้ใช้ได้" },
      { status: 500 }
    );
  }
}
