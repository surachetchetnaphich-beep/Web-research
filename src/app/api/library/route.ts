import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { normalizeSafeHttpUrl } from "@/lib/thesis-utils";
import { normalizeLibraryCategory } from "@/lib/library-utils";
import {
  fetchUserLibraryData,
  mapLibraryRowToDto,
} from "@/lib/library-server";
import type { DegreeLevel, UserRole } from "@/types/thesis";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: session.id },
    select: { id: true, role: true, degreeLevel: true },
  });
  if (!dbUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const data = await fetchUserLibraryData({
    userId: dbUser.id,
    role: dbUser.role as UserRole,
    degreeLevel: (dbUser.degreeLevel === "DOCTORAL"
      ? "DOCTORAL"
      : "MASTER") as DegreeLevel,
  });

  return NextResponse.json(data);
}

export async function POST(request: NextRequest) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const title = String(body.title || "").trim().slice(0, 200);
    const rawUrl = String(body.url || "").trim();
    const authorsYear = String(body.authorsYear || "").trim().slice(0, 160);
    const category = normalizeLibraryCategory(body.category);
    const tags = String(body.tags || "").trim().slice(0, 240);
    const summary = String(body.summary || "").trim().slice(0, 2000);

    const isShared = body.isShared === true;
    const shareToMaster = isShared ? body.shareToMaster === true : false;
    const shareToDoctoral = isShared ? body.shareToDoctoral === true : false;

    if (!title) {
      return NextResponse.json(
        { error: "กรุณากรอกชื่อบทความหรือเอกสารงานวิจัย" },
        { status: 400 }
      );
    }

    const { url, error: urlError } = normalizeSafeHttpUrl(rawUrl);
    if (urlError || !url) {
      return NextResponse.json(
        { error: urlError || "กรุณาระบุลิงก์เอกสารที่ถูกต้อง (http:// หรือ https://)" },
        { status: 400 }
      );
    }

    if (isShared && !shareToMaster && !shareToDoctoral) {
      return NextResponse.json(
        {
          error:
            "เมื่อเลือกแชร์เข้าห้องสมุดส่วนกลาง กรุณาติ๊กเลือกอย่างน้อย 1 กลุ่ม (ป.โท หรือ ป.เอก)",
        },
        { status: 400 }
      );
    }

    const created = await prisma.researchLibraryItem.create({
      data: {
        ownerId: session.id,
        title,
        url,
        authorsYear,
        category,
        tags,
        summary,
        isShared,
        shareToMaster,
        shareToDoctoral,
        sharedAt: isShared ? new Date() : null,
      },
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            role: true,
            degreeLevel: true,
            studentCode: true,
            avatarUrl: true,
          },
        },
      },
    });

    return NextResponse.json(
      { item: mapLibraryRowToDto(created) },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create library item error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถบันทึกรายการเอกสารวิจัยได้" },
      { status: 500 }
    );
  }
}
