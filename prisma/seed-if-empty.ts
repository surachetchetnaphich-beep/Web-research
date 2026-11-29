import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

export const DEFAULT_ADMIN_EMAIL =
  process.env.INITIAL_ADMIN_EMAIL || "admin@university.ac.th";
export const DEFAULT_ADMIN_PASSWORD =
  process.env.INITIAL_ADMIN_PASSWORD || "Admin@1234";
export const DEFAULT_ADMIN_NAME =
  process.env.INITIAL_ADMIN_NAME || "ผู้ดูแลระบบ (System Admin)";

async function main() {
  const existingUsers = await prisma.user.count();
  if (existingUsers > 0) {
    console.log(
      `[seed-if-empty] Database already contains ${existingUsers} user(s). Skipping initialization.`
    );
    return;
  }

  console.log(
    "[seed-if-empty] Empty database detected. Creating initial System Admin account..."
  );

  const passwordHash = await bcrypt.hash(DEFAULT_ADMIN_PASSWORD, 10);

  await prisma.user.create({
    data: {
      email: DEFAULT_ADMIN_EMAIL.toLowerCase(),
      passwordHash,
      name: DEFAULT_ADMIN_NAME,
      role: "ADMIN",
      department: "ผู้ดูแลระบบกลาง",
    },
  });

  console.log("[seed-if-empty] Initial Admin created:", DEFAULT_ADMIN_EMAIL);
}

main()
  .catch((e) => {
    console.error("[seed-if-empty] Error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
