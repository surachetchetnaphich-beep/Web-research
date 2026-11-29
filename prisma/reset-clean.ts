import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Resetting database to clean initial state (Admin only)...");

  await prisma.announcement.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.meetingNote.deleteMany();
  await prisma.thesisProfile.deleteMany();
  await prisma.user.deleteMany();

  const email = (process.env.INITIAL_ADMIN_EMAIL || "admin@university.ac.th").toLowerCase();
  const password = process.env.INITIAL_ADMIN_PASSWORD || "Admin@1234";
  const name = process.env.INITIAL_ADMIN_NAME || "ผู้ดูแลระบบ (System Admin)";
  const passwordHash = await bcrypt.hash(password, 10);

  await prisma.user.create({
    data: {
      email,
      passwordHash,
      name,
      role: "ADMIN",
      department: "ผู้ดูแลระบบกลาง",
    },
  });

  console.log("Clean reset completed!");
  console.log(`  Admin Email:    ${email}`);
  console.log(`  Admin Password: ${password}`);
  console.log("  Students:       0 (ready for real data entry)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
