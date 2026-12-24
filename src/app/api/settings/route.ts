import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteSettings, invalidateSiteSettingsCache } from "@/lib/settings";
import { getGeminiConfig } from "@/lib/ai-agent";
import { normalizeSafeHttpUrl } from "@/lib/thesis-utils";
import {
  parseAnnouncementBarConfig,
  sanitizeAnnouncementBarConfig,
} from "@/lib/announcement-bar";

const VALID_ACCENTS = ["indigo", "blue", "teal", "emerald", "rose"];

export const dynamic = "force-dynamic";

export async function GET() {
  const settings = await getSiteSettings();
  const gemini = getGeminiConfig();
  return NextResponse.json({
    settings,
    aiConfigured: gemini.configured,
    aiModel: gemini.model,
  });
}

export async function PATCH(request: NextRequest) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "ADMIN") {
    return NextResponse.json(
      { error: "เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถตั้งค่าชื่อเว็บไซต์และหลักสูตรได้" },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const siteName = String(body.siteName || "").trim();
    const siteSubtitle = String(body.siteSubtitle || "").trim();
    const academicTerm = String(body.academicTerm || "").trim();
    const contactNote = String(body.contactNote || "").trim();
    const accentColor = VALID_ACCENTS.includes(String(body.accentColor))
      ? String(body.accentColor)
      : "indigo";
    const allowPeerLinkSharing =
      typeof body.allowPeerLinkSharing === "boolean"
        ? body.allowPeerLinkSharing
        : true;
    const rawThreshold =
      body.mentorThresholdPercent !== undefined
        ? Number(body.mentorThresholdPercent)
        : undefined;
    const mentorThresholdPercent =
      rawThreshold !== undefined && Number.isFinite(rawThreshold)
        ? Math.max(10, Math.min(100, Math.round(rawThreshold)))
        : undefined;
    const aiAgentEnabled =
      typeof body.aiAgentEnabled === "boolean"
        ? body.aiAgentEnabled
        : undefined;
    const rawAiLimit =
      body.aiAgentDailyLimit !== undefined
        ? Number(body.aiAgentDailyLimit)
        : undefined;
    const aiAgentDailyLimit =
      rawAiLimit !== undefined && Number.isFinite(rawAiLimit)
        ? Math.max(0, Math.min(500, Math.round(rawAiLimit)))
        : undefined;
    const rawAiTokenLimit =
      body.aiDailyTokenLimit !== undefined
        ? Number(body.aiDailyTokenLimit)
        : undefined;
    const aiDailyTokenLimit =
      rawAiTokenLimit !== undefined && Number.isFinite(rawAiTokenLimit)
        ? Math.max(0, Math.min(50_000_000, Math.round(rawAiTokenLimit)))
        : undefined;
    const aiAgentCustomPrompt =
      typeof body.aiAgentCustomPrompt === "string"
        ? body.aiAgentCustomPrompt.trim().slice(0, 1500)
        : undefined;

    if (!siteName) {
      return NextResponse.json(
        { error: "กรุณากรอกชื่อระบบหรือชื่อกลุ่มวิจัย" },
        { status: 400 }
      );
    }

    const { url: logoUrl, error: logoError } = normalizeSafeHttpUrl(body.logoUrl);
    if (logoError) {
      return NextResponse.json({ error: logoError }, { status: 400 });
    }

    let serializedAnnouncementBar: string | undefined;
    if (body.announcementBar !== undefined) {
      const currentSettings = await getSiteSettings();
      const { config: nextAnnBar, error: annError } =
        sanitizeAnnouncementBarConfig(
          body.announcementBar,
          currentSettings.announcementBar
        );
      if (annError) {
        return NextResponse.json({ error: annError }, { status: 400 });
      }
      serializedAnnouncementBar = JSON.stringify(nextAnnBar);
    }

    const updated = await prisma.siteSettings.upsert({
      where: { id: "default" },
      create: {
        id: "default",
        siteName,
        siteSubtitle:
          siteSubtitle || "ระบบติดตามความคืบหน้าวิทยานิพนธ์ระดับบัณฑิตศึกษา",
        academicTerm,
        contactNote:
          contactNote ||
          "หากยังไม่มีบัญชีหรือลืมรหัสผ่าน กรุณาติดต่อผู้ดูแลระบบ (Admin)",
        logoUrl,
        accentColor,
        allowPeerLinkSharing,
        mentorThresholdPercent: mentorThresholdPercent ?? 50,
        aiAgentEnabled: aiAgentEnabled ?? true,
        aiAgentDailyLimit: aiAgentDailyLimit ?? 30,
        aiDailyTokenLimit: aiDailyTokenLimit ?? 0,
        aiAgentCustomPrompt: aiAgentCustomPrompt ?? "",
        ...(serializedAnnouncementBar !== undefined
          ? { announcementBarConfig: serializedAnnouncementBar }
          : {}),
      },
      update: {
        siteName,
        siteSubtitle:
          siteSubtitle || "ระบบติดตามความคืบหน้าวิทยานิพนธ์ระดับบัณฑิตศึกษา",
        academicTerm,
        contactNote:
          contactNote ||
          "หากยังไม่มีบัญชีหรือลืมรหัสผ่าน กรุณาติดต่อผู้ดูแลระบบ (Admin)",
        logoUrl,
        accentColor,
        allowPeerLinkSharing,
        ...(mentorThresholdPercent !== undefined
          ? { mentorThresholdPercent }
          : {}),
        ...(aiAgentEnabled !== undefined ? { aiAgentEnabled } : {}),
        ...(aiAgentDailyLimit !== undefined ? { aiAgentDailyLimit } : {}),
        ...(aiDailyTokenLimit !== undefined ? { aiDailyTokenLimit } : {}),
        ...(aiAgentCustomPrompt !== undefined ? { aiAgentCustomPrompt } : {}),
        ...(serializedAnnouncementBar !== undefined
          ? { announcementBarConfig: serializedAnnouncementBar }
          : {}),
      },
    });

    invalidateSiteSettingsCache();

    return NextResponse.json({
      settings: {
        siteName: updated.siteName,
        siteSubtitle: updated.siteSubtitle,
        academicTerm: updated.academicTerm,
        contactNote: updated.contactNote,
        logoUrl: updated.logoUrl,
        accentColor: updated.accentColor,
        allowPeerLinkSharing: updated.allowPeerLinkSharing,
        mentorThresholdPercent: updated.mentorThresholdPercent,
        aiAgentEnabled: updated.aiAgentEnabled,
        aiAgentDailyLimit: updated.aiAgentDailyLimit,
        aiDailyTokenLimit: updated.aiDailyTokenLimit,
        aiAgentCustomPrompt: updated.aiAgentCustomPrompt,
        announcementBar: parseAnnouncementBarConfig(
          updated.announcementBarConfig
        ),
      },
    });
  } catch (error) {
    console.error("Update site settings error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถบันทึกการตั้งค่าเว็บไซต์ได้" },
      { status: 500 }
    );
  }
}
