import { PrismaClient } from "@prisma/client";
import { seedDemoData } from "./seed";

const prisma = new PrismaClient();

async function main() {
  const existingUsers = await prisma.user.count();
  if (existingUsers > 0) {
    console.log(
      `[seed-if-empty] Database already contains ${existingUsers} users. Skipping automatic seed.`
    );
    return;
  }

  console.log("[seed-if-empty] Empty database detected. Seeding initial demo data...");
  await seedDemoData(prisma);
}

main()
  .catch((e) => {
    console.error("[seed-if-empty] Error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
