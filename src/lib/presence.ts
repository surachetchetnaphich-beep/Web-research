import { prisma } from "@/lib/prisma";

// If a user with an existing persistent login cookie returns after >= 60 minutes of inactivity,
// count it as a new visit (loginCount + 1) and refresh lastLoginAt automatically.
const SESSION_REVISIT_GAP_MS = 60 * 60 * 1000;

export async function touchUserPresence(
  userId: string,
  now: Date = new Date()
): Promise<void> {
  const cutoff = new Date(now.getTime() - SESSION_REVISIT_GAP_MS);

  // Atomic conditional update prevents double-counting when multiple tabs/requests fire together
  const revisited = await prisma.user
    .updateMany({
      where: {
        id: userId,
        OR: [{ lastActiveAt: null }, { lastActiveAt: { lte: cutoff } }],
      },
      data: {
        loginCount: { increment: 1 },
        lastLoginAt: now,
        lastActiveAt: now,
      },
    })
    .catch(() => ({ count: 0 }));

  if (revisited.count === 0) {
    await prisma.user
      .update({
        where: { id: userId },
        data: { lastActiveAt: now },
      })
      .catch(() => {});
  }
}
