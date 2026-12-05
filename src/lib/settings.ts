import { prisma } from "@/lib/prisma";
import { DEFAULT_BRANDING } from "@/lib/branding-client";
import {
  DEFAULT_DOCTORAL_MILESTONE_ITEMS,
  DEFAULT_MILESTONE_ITEMS,
  parseMilestoneConfig,
} from "@/lib/thesis-utils";
import type { AccentColor, SiteBranding } from "@/types/thesis";

const VALID_ACCENTS: AccentColor[] = [
  "indigo",
  "blue",
  "teal",
  "emerald",
  "rose",
];

export async function getSiteSettings(): Promise<SiteBranding> {
  try {
    const row = await prisma.siteSettings.findUnique({
      where: { id: "default" },
    });
    if (!row) return DEFAULT_BRANDING;

    const accentColor = VALID_ACCENTS.includes(row.accentColor as AccentColor)
      ? (row.accentColor as AccentColor)
      : "indigo";

    return {
      siteName: row.siteName || DEFAULT_BRANDING.siteName,
      siteSubtitle: row.siteSubtitle || DEFAULT_BRANDING.siteSubtitle,
      academicTerm: row.academicTerm || "",
      contactNote: row.contactNote || DEFAULT_BRANDING.contactNote,
      logoUrl: row.logoUrl || null,
      accentColor,
      allowPeerLinkSharing: row.allowPeerLinkSharing,
      milestoneDefinitions: parseMilestoneConfig(
        row.milestoneConfig,
        DEFAULT_MILESTONE_ITEMS
      ),
      doctoralMilestoneDefinitions: parseMilestoneConfig(
        row.doctoralMilestoneConfig,
        DEFAULT_DOCTORAL_MILESTONE_ITEMS
      ),
      chatRetentionDays:
        typeof row.chatRetentionDays === "number" ? row.chatRetentionDays : 30,
      mentorThresholdPercent:
        typeof row.mentorThresholdPercent === "number"
          ? Math.max(10, Math.min(100, Math.round(row.mentorThresholdPercent)))
          : 50,
    };
  } catch {
    // Safe fallback during static build or before initial migration
    return DEFAULT_BRANDING;
  }
}
