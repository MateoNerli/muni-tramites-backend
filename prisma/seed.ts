import "dotenv/config";
import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? "admin@sannicolas.gob.ar";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "Admin123!";
  const citizenEmail = process.env.SEED_CITIZEN_EMAIL ?? "vecino@example.com";
  const citizenPassword = process.env.SEED_CITIZEN_PASSWORD ?? "Vecino123!";

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      name: "Administrador Municipal",
      passwordHash: await bcrypt.hash(adminPassword, 10),
      role: Role.ADMIN,
    },
  });

  const citizen = await prisma.user.upsert({
    where: { email: citizenEmail },
    update: {},
    create: {
      email: citizenEmail,
      name: "Vecino de Prueba",
      passwordHash: await bcrypt.hash(citizenPassword, 10),
      role: Role.CIUDADANO,
    },
  });

  console.log("Seed completado:");
  console.log(`  Admin:   ${admin.email} / ${adminPassword}`);
  console.log(`  Vecino:  ${citizen.email} / ${citizenPassword}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
