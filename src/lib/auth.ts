import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import * as schema from "@/db/schema";

const baseURL = process.env.BETTER_AUTH_URL || "http://127.0.0.1:3847";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
  },
  secret: process.env.BETTER_AUTH_SECRET,
  rateLimit: {
    customRules: {
      "/sign-in/email": { window: 60, max: 40 },
    },
  },
  baseURL,
  trustedOrigins: [baseURL],
  plugins: [nextCookies()],
});
