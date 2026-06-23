import NextAuth from "next-auth";
import { authConfig } from "./config";
import { db } from "@/lib/db";
import { PrismaAdapter } from "@auth/prisma-adapter";

const adapter = PrismaAdapter(db);

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter,
});
