import { prisma } from "@/lib/prisma";
export { CHAT_RETENTION_OPTIONS, getChatRetentionLabel } from "@/lib/chat-utils";

export function canUsersChat(roleA: string, roleB: string): boolean {
  // Students may only chat with Advisors / Co-Advisors / Admin, never student-to-student
  if (roleA === "STUDENT" && roleB === "STUDENT") {
    return false;
  }
  return true;
}

// Lightweight in-memory throttle so auto-cleanup doesn't run DELETE on every single 4-second poll
let lastPruneAt = 0;
let cachedRetentionDays = 30;
const PRUNE_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

export async function pruneExpiredChatMessages(force = false): Promise<{
  retentionDays: number;
  deletedCount: number;
}> {
  const now = Date.now();
  if (!force && now - lastPruneAt < PRUNE_INTERVAL_MS) {
    return { retentionDays: cachedRetentionDays, deletedCount: 0 };
  }

  try {
    const settings = await prisma.siteSettings.findUnique({
      where: { id: "default" },
      select: { chatRetentionDays: true },
    });
    const retentionDays =
      typeof settings?.chatRetentionDays === "number"
        ? settings.chatRetentionDays
        : 30;

    cachedRetentionDays = retentionDays;
    lastPruneAt = now;

    if (retentionDays <= 0) {
      return { retentionDays: 0, deletedCount: 0 };
    }

    const cutoff = new Date(now - retentionDays * 24 * 60 * 60 * 1000);
    const result = await prisma.chatMessage.deleteMany({
      where: {
        createdAt: { lt: cutoff },
      },
    });

    return { retentionDays, deletedCount: result.count };
  } catch (error) {
    console.error("Chat auto-prune error:", error);
    return { retentionDays: cachedRetentionDays, deletedCount: 0 };
  }
}
