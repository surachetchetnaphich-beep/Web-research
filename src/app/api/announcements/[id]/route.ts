import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, isAdvisorOrAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const VALID_CATEGORIES = ["ANNOUNCEMENT", "FORM", "RESOURCE", "SCHEDULE"];
const VALID_TARGET_DEGREES = ["ALL", "MASTER", "DOCTORAL"];

function normalizeSafeUrl(raw: unknown): { url: string | null; error?: string } {
  if (raw === undefined || raw === null) return { url: null };
  const trimmed = String(raw).trim();
  if (!trimmed) return { url: null };

  const candidate =
    trimmed.startsWith("http://") || trimmed.startsWith("https://")
      ? trimmed
      : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { url: null, error: "URL ต้องขึ้นต้นด้วย http:// หรือ https:// เท่านั้น" };
    }
    return { url: parsed.toString() };
  } catch {
    return { url: null, error: "รูปแบบ URL ไม่ถูกต้อง กรุณาตรวจสอบลิงก์อีกครั้ง" };
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.announcement.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "ไม่พบข่าวสารที่ต้องการแก้ไข" }, { status: 404 });
  }

  const canModify =
    isAdvisorOrAdmin(session.role) ||
    (session.role === "CO_ADVISOR" && existing.authorId === session.id);

  if (!canModify) {
    return NextResponse.json(
      { error: "คุณไม่มีสิทธิ์แก้ไขข่าวสารนี้" },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();

    let nextUrl = existing.url;
    if ("url" in body) {
      const { url, error: urlError } = normalizeSafeUrl(body.url);
      if (urlError) {
        return NextResponse.json({ error: urlError }, { status: 400 });
      }
      nextUrl = url;
    }

    const updated = await prisma.announcement.update({
      where: { id },
      data: {
        title:
          typeof body.title === "string" && body.title.trim()
            ? body.title.trim()
            : existing.title,
        description:
          typeof body.description === "string"
            ? body.description.trim()
            : existing.description,
        url: nextUrl,
        urlLabel:
          "urlLabel" in body
            ? String(body.urlLabel || "").trim() || null
            : existing.urlLabel,
        category:
          typeof body.category === "string" &&
          VALID_CATEGORIES.includes(body.category)
            ? body.category
            : existing.category,
        targetDegree:
          typeof body.targetDegree === "string" &&
          VALID_TARGET_DEGREES.includes(body.targetDegree)
            ? body.targetDegree
            : existing.targetDegree,
        isPinned:
          typeof body.isPinned === "boolean" ? body.isPinned : existing.isPinned,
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

    return NextResponse.json({ announcement: updated });
  } catch (error) {
    console.error("Update announcement error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถแก้ไขข่าวสารได้" },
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
  const existing = await prisma.announcement.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "ไม่พบข่าวสารที่ต้องการลบ" }, { status: 404 });
  }

  const canModify =
    isAdvisorOrAdmin(session.role) ||
    (session.role === "CO_ADVISOR" && existing.authorId === session.id);

  if (!canModify) {
    return NextResponse.json(
      { error: "คุณไม่มีสิทธิ์ลบข่าวสารนี้" },
      { status: 403 }
    );
  }

  await prisma.announcement.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
