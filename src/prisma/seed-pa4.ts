import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.ts";
import { hashPassword } from "../lib/auth/password.mjs";
import { assertDemoDatabaseUrl, demoHubKeys, seedDemoAccounts } from "./seed-demo-accounts.ts";

const databaseUrl = process.env.DATABASE_URL ?? "";
assertDemoDatabaseUrl(databaseUrl);
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });

try {
  const hubs = await prisma.$transaction(async (tx) => {
    const [database] = await tx.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;
    if (database?.name !== "veylo_demo") throw new Error("Connected database is not veylo_demo");
    const hubA = await tx.hub.upsert({ where: { code: demoHubKeys.hubA }, update: {}, create: { code: demoHubKeys.hubA, name: "Synthetic Hub A" } });
    const hubB = await tx.hub.upsert({ where: { code: demoHubKeys.hubB }, update: {}, create: { code: demoHubKeys.hubB, name: "Synthetic Hub B" } });
    return { hubAId: hubA.id, hubBId: hubB.id };
  });

  await seedDemoAccounts(prisma, hubs, databaseUrl);

  const riders = [
    { name: "Demo Rider A", email: "rider-a@example.test", role: "RIDER" as const, hubId: hubs.hubAId, isActive: true, capacityKg: "10.00", serviceArea: "District 1 & 3" },
    { name: "Demo Rider B", email: "rider-b@example.test", role: "RIDER" as const, hubId: hubs.hubAId, isActive: true, capacityKg: "15.00", serviceArea: "District 3 & 5" },
    { name: "Demo Rider Inactive", email: "rider-inactive@example.test", role: "RIDER" as const, hubId: hubs.hubAId, isActive: false, capacityKg: "8.00", serviceArea: "District 4" },
    { name: "Demo Rider Hub B", email: "rider-hub-b@example.test", role: "RIDER" as const, hubId: hubs.hubBId, isActive: true, capacityKg: "12.00", serviceArea: "District 7" },
  ];

  const passwordHash = await hashPassword("Veylo-PA3-demo-only!");
  await prisma.$transaction(async (tx) => {
    for (const rider of riders) {
      const existing = await tx.user.findUnique({ where: { email: rider.email }, include: { accounts: true } });
      if (existing) {
        // A replay must preserve both deliberate account edits and original timestamps.
        if (existing.role !== rider.role || existing.hubId !== rider.hubId ||
          existing.isActive !== rider.isActive || !existing.capacityKg?.equals(rider.capacityKg) ||
          existing.serviceArea !== rider.serviceArea) {
          throw new Error("PA4 Rider fixture conflict. Existing account left unchanged.");
        }
        if (!existing.accounts.some((account) => account.providerId === "credential" && account.accountId === existing.id)) {
          await tx.account.create({
            data: { providerId: "credential", accountId: existing.id, userId: existing.id, password: passwordHash },
          });
        }
        continue;
      }
      const user = await tx.user.create({ data: rider });
      await tx.account.create({
        data: { providerId: "credential", accountId: user.id, userId: user.id, password: passwordHash },
      });
    }

    await tx.order.createMany({
      skipDuplicates: true,
      data: [
        {
          hubId: hubs.hubAId,
          order_code: "PA4-ORD-01",
          normalized_code: "pa4-ord-01",
          recipient_name: "Synthetic PA4 Recipient 1",
          recipient_phone: "0901000001",
          delivery_address: "101 Le Loi, District 1, Ho Chi Minh City",
          window_start: new Date("2026-12-01T00:00:00Z"),
          window_end: new Date("2026-12-01T02:00:00Z"),
          weight_kg: "1.20",
          priority: "HIGH",
          latitude: 10.7769,
          longitude: 106.7009,
        },
        {
          hubId: hubs.hubAId,
          order_code: "PA4-ORD-02",
          normalized_code: "pa4-ord-02",
          recipient_name: "Synthetic PA4 Recipient 2",
          recipient_phone: "0901000002",
          delivery_address: "202 Vo Van Tan, District 3, Ho Chi Minh City",
          window_start: new Date("2026-12-01T00:30:00Z"),
          window_end: new Date("2026-12-01T03:00:00Z"),
          weight_kg: "2.30",
          priority: "NORMAL",
          latitude: 10.7825,
          longitude: 106.6958,
        },
        {
          hubId: hubs.hubAId,
          order_code: "PA4-ORD-03",
          normalized_code: "pa4-ord-03",
          recipient_name: "Synthetic PA4 Recipient 3",
          recipient_phone: "0901000003",
          delivery_address: "303 Nguyen Trai, District 5, Ho Chi Minh City",
          window_start: new Date("2026-12-01T01:00:00Z"),
          window_end: new Date("2026-12-01T04:00:00Z"),
          weight_kg: "3.50",
          priority: "NORMAL",
          latitude: 10.7688,
          longitude: 106.6914,
        },
        {
          hubId: hubs.hubAId,
          order_code: "PA4-ORD-04",
          normalized_code: "pa4-ord-04",
          recipient_name: "Synthetic PA4 Recipient 4",
          recipient_phone: "0901000004",
          delivery_address: "404 Fallback Alley, District 3, Ho Chi Minh City",
          window_start: new Date("2026-12-01T01:30:00Z"),
          window_end: new Date("2026-12-01T04:30:00Z"),
          weight_kg: "1.50",
          priority: "NORMAL",
          latitude: null,
          longitude: null,
        },
        {
          hubId: hubs.hubBId,
          order_code: "PA4-HUBB-01",
          normalized_code: "pa4-hubb-01",
          recipient_name: "Synthetic PA4 Hub B Recipient",
          recipient_phone: "0902000001",
          delivery_address: "505 Nguyen Van Linh, District 7, Ho Chi Minh City",
          window_start: new Date("2026-12-01T01:00:00Z"),
          window_end: new Date("2026-12-01T04:00:00Z"),
          weight_kg: "2.00",
          priority: "HIGH",
          latitude: 10.7327,
          longitude: 106.7219,
        },
      ],
    });
  });

  console.log("PA4 synthetic fixtures ready: 4 same/cross-hub riders and 5 PA4 orders; existing rows preserved.");
} finally {
  await prisma.$disconnect();
}
