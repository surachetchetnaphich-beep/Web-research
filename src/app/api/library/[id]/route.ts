import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { normalizeSafeHttpUrl } from "@/lib/thesis-utils";
import { normalizeLibraryCategory } from "@/lib/library-utils";
import { mapLibraryRowToDto } from "@/lib/library-server";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.researchLibraryItem.findUnique({
    where: { id },
  });
  if (!existing) {
    return NextResponse.json({ error: "ไม่พบรายการเอกสารนี้" }, { status: 404 });
  }

  const isOwner = existing.ownerId === session.id;
  const isAdmin = session.role === "ADMIN";
  if (!isOwner && !isAdmin) {
    return NextResponse.json(
      { error: "คุณไม่มีสิทธิ์แก้ไขรายการเอกสารนี้" },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();

    // Admin moderating another user's shared item can only unshare/adjust share scope
    if (!isOwner && isAdmin) {
      const nextIsShared =
        typeof body.isShared === "boolean" ? body.isShared : existing.isShared;
      const nextMaster = nextIsShared
        ? typeof body.shareToMaster === "boolean"
          ? body.shareToMaster
          : existing.shareToMaster
        : false;
      const nextDoctoral = nextIsShared
        ? typeof body.shareToDoctoral === "boolean"
          ? body.shareToDoctoral
          : existing.shareToDoctoral
        : false;

      if (nextIsShared && !nextMaster && !nextDoctoral) {
        return NextResponse.json(
          { error: "กรุณาเลือกอย่างน้อย 1 กลุ่มเป้าหมาย (ป.โท หรือ ป.เอก)" },
          { status: 400 }
        );
      }

      const updated = await prisma.researchLibraryItem.update({
        where: { id },
        data: {
          isShared: nextIsShared,
          shareToMaster: nextMaster,
          shareToDoctoral: nextDoctoral,
          sharedAt: nextIsShared ? existing.sharedAt || new Date() : null,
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
      return NextResponse.json({ item: mapLibraryRowToDto(updated) });
    }

    const title =
      body.title !== undefined
        ? String(body.title || "").trim().slice(0, 200)
        : existing.title;
    if (!title) {
      return NextResponse.json(
        { error: "กรุณากรอกชื่อบทความหรือเอกสารงานวิจัย" },
        { status: 400 }
      );
    }

    let nextUrl = existing.url;
    if (body.url !== undefined) {
      const normalized = normalizeSafeHttpUrl(body.url);
      if (normalized.error || !normalized.url) {
        return NextResponse.json(
          { error: normalized.error || "รูปแบบ URL ไม่ถูกต้อง" },
          { status: 400 }
        );
      }
      nextUrl = normalized.url;
    }

    const authorsYear =
      body.authorsYear !== undefined
        ? String(body.authorsYear || "").trim().slice(0, 160)
        : existing.authorsYear;
    const category =
      body.category !== undefined
        ? normalizeLibraryCategory(body.category)
        : existing.category;
    const tags =
      body.tags !== undefined
        ? String(body.tags || "").trim().slice(0, 240)
        : existing.tags;
    const summary =
      body.summary !== undefined
        ? String(body.summary || "").trim().slice(0, 2000)
        : existing.summary;

    const nextIsShared =
      typeof body.isShared === "boolean" ? body.isShared : existing.isShared;
    const nextShareToMaster = nextIsShared
      ? typeof body.shareToMaster === "boolean"
        ? body.shareToMaster
        : existing.shareToMaster
      : false;
    const nextShareToDoctoral = nextIsShared
      ? typeof body.shareToDoctoral === "boolean"
        ? body.shareToDoctoral
        : existing.shareToDoctoral
      : false;

    if (nextIsShared && !nextShareToMaster && !nextShareToDoctoral) {
      return NextResponse.json(
        {
          error:
            "เมื่อเลือกแชร์เข้าห้องสมุดส่วนกลาง กรุณาติ๊กเลือกอย่างน้อย 1 กลุ่ม (ป.โท หรือ ป.เอก)",
        },
        { status: 400 }
      );
    }

    // Update sharedAt when newly turned on, keep existing timestamp when already shared
    const nextSharedAt = nextIsShared
      ? existing.isShared && existing.sharedAt
        ? existing.sharedAt
        : new Date()
      : null;

    const updated = await prisma.researchLibraryItem.update({
      where: { id },
      data: {
        title,
        url: nextUrl,
        authorsYear,
        category,
        tags,
        summary,
        isShared: nextIsShared,
        shareToMaster: nextShareToMaster,
        shareToDoctoral: nextShareToDoctoral,
        sharedAt: nextSharedAt,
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

    return NextResponse.json({ item: mapLibraryRowToDto(updated) });
  } catch (error) {
    console.error("Update library item error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถอัปเดตรายการเอกสารได้" },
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

  const { id } = await context.params;
  const existing = await prisma.researchLibraryItem.findUnique({
    where: { id },
    select: { id: true, ownerId: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "ไม่พบรายการเอกสารนี้" }, { status: 404 });
  }

  if (existing.ownerId !== session.id && session.role !== "ADMIN") {
    return NextResponse.json(
      { error: "คุณไม่มีสิทธิ์ลบรายการเอกสารนี้" },
      { status: 403 }
    );
  }

  await prisma.researchLibraryItem.delete({ where: { id } });
  return NextResponse.json({ ok: true, deletedId: id });
}
