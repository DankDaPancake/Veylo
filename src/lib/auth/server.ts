import "server-only";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { eligible } from "@/lib/admin/policy";
import { prismaAdapter } from "@better-auth/prisma-adapter";
import { getPrisma } from "@/lib/db";
import { hashPassword, verifyPassword } from "./password.mjs";

async function checkSessionEligibility(userId: string, createdSessionId?: string) {
  const user = await getPrisma().user.findUnique({
    where: { id: userId }, select: { isActive: true, role: true, hubId: true },
  });
  if (eligible(user)) return;
  if (createdSessionId) {
    await getPrisma().session.deleteMany({ where: { id: createdSessionId, userId } });
  }
  throw new APIError("UNAUTHORIZED", { code: "INVALID_EMAIL_OR_PASSWORD", message: "Invalid email or password" });
}

function createAuth() {
  const secret = process.env.BETTER_AUTH_SECRET;
  const baseURL = process.env.BETTER_AUTH_URL;
  if (!secret || !baseURL) throw new Error("Better Auth environment configuration is required");
  return betterAuth({
    secret,
    baseURL,
    database: prismaAdapter(getPrisma(), { provider: "postgresql" }),
    databaseHooks: {
      session: {
        create: {
          before: async session => { await checkSessionEligibility(session.userId); },
          // A concurrent deactivation could commit after the first read but before insertion.
          after: async session => { await checkSessionEligibility(session.userId, session.id); },
        },
      },
    },
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      password: {
        hash: hashPassword,
        verify: ({ password, hash }) => verifyPassword(password, hash),
      },
    },
    session: { expiresIn: 8 * 60 * 60, disableSessionRefresh: true },
  });
}

let auth: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  return (auth ??= createAuth());
}
