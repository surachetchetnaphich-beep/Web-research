import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, isAdvisorOrAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteSettings, invalidateSiteSettingsCache } from "@/lib/settings";
import type { MilestoneDefinition } from "@/types/thesis";

export async function GET() {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const settings = await getSiteSettings();
  return NextResponse.json({
    milestones: settings.milestoneDefinitions,
    doctoralMilestones: settings.doctoralMilestoneDefinitions,
  });
}

export async function PUT(request: NextRequest) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAdvisorOrAdmin(session.role)) {
    return NextResponse.json(
      { error: "เฉพาะอาจารย์ที่ปรึกษาหลักหรือผู้ดูแลระบบเท่านั้นที่สามารถกำหนดหัวข้อเกณฑ์จบได้" },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const degreeLevel =
      body.degreeLevel === "DOCTORAL" ? "DOCTORAL" : "MASTER";
    if (!Array.isArray(body.milestones)) {
      return NextResponse.json(
        { error: "ข้อมูลหัวข้อเกณฑ์จบไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const cleaned: MilestoneDefinition[] = [];
    const seenKeys = new Set<string>();

    for (let i = 0; i < body.milestones.length; i++) {
      const raw = body.milestones[i];
      if (!raw || typeof raw !== "object") continue;

      const full = String(raw.full || "").trim();
      if (!full) continue;

      const short =
        String(raw.short || "").trim() ||
        (full.length > 18 ? full.slice(0, 18) : full);

      let key = String(raw.key || "").trim();
      if (!key || seenKeys.has(key)) {
        key = `ms_${Date.now()}_${i}`;
      }
      seenKeys.add(key);

      cleaned.push({ key, short, full });
    }

    if (cleaned.length === 0) {
      return NextResponse.json(
        { error: "กรุณากำหนดหัวข้อเกณฑ์สำเร็จการศึกษาอย่างน้อย 1 ข้อ" },
        { status: 400 }
      );
    }

    if (cleaned.length > 15) {
      return NextResponse.json(
        { error: "กำหนดหัวข้อเกณฑ์สำเร็จการศึกษาได้สูงสุด 15 ข้อ" },
        { status: 400 }
      );
    }

    const serialized = JSON.stringify(cleaned);

    if (degreeLevel === "DOCTORAL") {
      await prisma.siteSettings.upsert({
        where: { id: "default" },
        create: {
          id: "default",
          doctoralMilestoneConfig: serialized,
        },
        update: {
          doctoralMilestoneConfig: serialized,
        },
      });
    } else {
      await prisma.siteSettings.upsert({
        where: { id: "default" },
        create: {
          id: "default",
          milestoneConfig: serialized,
        },
        update: {
          milestoneConfig: serialized,
        },
      });
    }

    invalidateSiteSettingsCache();

    return NextResponse.json({ milestones: cleaned, degreeLevel });
  } catch (error) {
    console.error("Update milestones config error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถบันทึกหัวข้อเกณฑ์สำเร็จการศึกษาได้" },
      { status: 500 }
    );
  }
}
