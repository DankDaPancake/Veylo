import { readFile } from "node:fs/promises";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Role } from "../generated/prisma/client.ts";
import { hashPassword } from "../lib/auth/password.mjs";
import { assertDemoDatabaseUrl } from "./seed-demo-accounts.ts";
import type t05 from "../../docs/test/pa4-fixtures/f03-f04-contract-v0.1.json";

const databaseUrl = process.env.DATABASE_URL ?? "";
assertDemoDatabaseUrl(databaseUrl);
const password = process.env.VEYLO_PA4_DEMO_PASSWORD;
if (!password || password.length < 12) throw new Error("Set a local VEYLO_PA4_DEMO_PASSWORD of at least 12 characters");
const fixture: typeof t05 = JSON.parse(await readFile(new URL("../../docs/test/pa4-fixtures/f03-f04-contract-v0.1.json", import.meta.url), "utf8"));
const { shift, stops } = fixture.publishedShift.response.body;
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
try {
  const accounts: Array<(typeof fixture.roles.assignedRider) & { email: string; passwordHash: string }> = [];
  for (const person of Object.values(fixture.roles)) {
    accounts.push({ ...person, email: person.id + "@example.test", passwordHash: await hashPassword(password) });
  }
  await db.$transaction(async tx => {
    const [target] = await tx.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;
    if (target.name !== "veylo_demo") throw new Error("Wrong demo database");
    const hub = await tx.hub.upsert({ where: { id: shift.hubId }, update: {}, create: { id: shift.hubId, code: "pa4-a", name: "PA4 Hub A" } });
    if (hub.code !== "pa4-a") throw new Error("Synthetic hub ID conflict");
    for (const person of accounts) {
      const user = await tx.user.upsert({ where: { id: person.id }, update: {}, create: {
        id: person.id, name: person.id, email: person.email, role: person.role as Role, hubId: hub.id,
        accounts: { create: { accountId: person.id, providerId: "credential", password: person.passwordHash } },
      } });
      if (user.email !== person.email || user.role !== person.role || user.hubId !== hub.id) throw new Error("Synthetic identity conflict");
    }
    const seeded = await tx.shift.upsert({ where: { id: shift.id }, update: {}, create: {
      ...shift, state: "PUBLISHED", startsAt: new Date(shift.startsAt), endsAt: new Date(shift.endsAt), publishedAt: new Date(shift.publishedAt),
    } });
    if (seeded.hubId !== hub.id || seeded.riderId !== shift.riderId) throw new Error("Synthetic shift ID conflict");
    // A later published shift gives UC13 a real, non-overlapping redispatch destination.
    await tx.shift.upsert({where:{id:"shift-pa4-return"},update:{},create:{
      id:"shift-pa4-return", hubId:hub.id, riderId:shift.riderId, state:"PUBLISHED",
      startsAt:new Date(shift.endsAt), endsAt:new Date(Date.parse(shift.endsAt)+3*3600000),
      publishedAt:new Date(shift.publishedAt), capacityKg:shift.capacityKg,
    }});
    const addressKey=stops[0].order.deliveryAddress.trim().toLowerCase();
    await tx.publishedGuide.upsert({where:{hubId_addressKey:{hubId:hub.id,addressKey}},update:{},create:{
      hubId:hub.id,addressKey,guidance:"Synthetic guide: use the signed visitor entrance.",
    }});
    for (const stop of stops) {
      const o = stop.order;
      const order = await tx.order.upsert({ where: { id: o.id }, update: {}, create: {
        id: o.id, hubId: hub.id, order_code: o.orderCode, normalized_code: o.orderCode.toLowerCase(),
        recipient_name: o.recipientName, recipient_phone: o.recipientPhone, delivery_address: o.deliveryAddress,
        priority: o.priority === "HIGH" ? "HIGH" : "NORMAL", weight_kg: o.weightKg,
        latitude: o.coordinates?.latitude, longitude: o.coordinates?.longitude, note: o.note,
        window_start: new Date(o.deliveryWindowStartsAt), window_end: new Date(o.deliveryWindowEndsAt),
      } });
      if (order.hubId !== hub.id || order.order_code !== o.orderCode) throw new Error("Synthetic order ID conflict");
      const saved = await tx.shiftStop.upsert({ where: { id: stop.id }, update: {}, create: {
        id: stop.id, shiftId: shift.id, orderId: order.id, sequence: stop.sequence, version: stop.version,
      } });
      if (saved.shiftId !== shift.id || saved.orderId !== order.id) throw new Error("Synthetic stop ID conflict");
    }
  });
  console.log("T05 v0.1 ready: shift-pa4-a01, two ordered stops, two Riders and one Dispatcher.");
} finally {
  await db.$disconnect();
}
