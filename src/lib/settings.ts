import { revalidateTag, unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { DEFAULT_BRANDING } from "@/lib/branding-client";
import {
  DEFAULT_DOCTORAL_MILESTONE_ITEMS,
  DEFAULT_MILESTONE_ITEMS,
  parseMilestoneConfig,
} from "@/lib/thesis-utils";
import { parseAnnouncementBarConfig } from "@/lib/announcement-bar";
import type { AccentColor, SiteBranding } from "@/types/thesis";

const VALID_ACCENTS: AccentColor[] = [
  "indigo",
  "blue",
  "teal",
  "emerald",
  "rose",
];

const SITE_SETTINGS_CACHE_TAG = "site-settings";

async function fetchSiteSettingsFromDb(): Promise<SiteBranding> {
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
    announcementBar: parseAnnouncementBarConfig(row.announcementBarConfig),
    aiAgentEnabled:
      typeof row.aiAgentEnabled === "boolean" ? row.aiAgentEnabled : true,
    aiAgentDailyLimit:
      typeof row.aiAgentDailyLimit === "number"
        ? Math.max(0, Math.min(500, Math.round(row.aiAgentDailyLimit)))
        : 30,
    aiDailyTokenLimit:
      typeof row.aiDailyTokenLimit === "number"
        ? Math.max(0, Math.min(50_000_000, Math.round(row.aiDailyTokenLimit)))
        : 0,
    aiAgentCustomPrompt:
      typeof row.aiAgentCustomPrompt === "string"
        ? row.aiAgentCustomPrompt.trim().slice(0, 1500)
        : "",
  };
}

const getCachedSiteSettings = unstable_cache(
  fetchSiteSettingsFromDb,
  ["site-settings-default"],
  {
    revalidate: 300, // 5 minutes; invalidated immediately on admin save
    tags: [SITE_SETTINGS_CACHE_TAG],
  }
);

export async function getSiteSettings(): Promise<SiteBranding> {
  try {
    return await getCachedSiteSettings();
  } catch {
    try {
      return await fetchSiteSettingsFromDb();
    } catch {
      // Safe fallback during static build or before initial migration
      return DEFAULT_BRANDING;
    }
  }
}

export function invalidateSiteSettingsCache(): void {
  try {
    revalidateTag(SITE_SETTINGS_CACHE_TAG);
  } catch {
    // Ignore when called outside a Next.js request context
  }
}
