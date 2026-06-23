import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const env = createEnv({
  server: {
    // ── Core (required now) ─────────────────────────
    DATABASE_URL: z.string().url(),
    AUTH_SECRET: z.string().min(1),
    QR_SIGNING_SECRET: z.string().min(1),
    APP_BASE_URL: z.string().url(),

    // ── Redis / BullMQ (required from Phase 6) ──────
    REDIS_URL: z.string().url(),

    // ── WhatsApp Cloud API (required from Phase 6) ───
    WHATSAPP_API_VERSION: z.string().regex(/^v\d+\.\d+$/),
    WHATSAPP_PHONE_NUMBER_ID: z.string(),
    WHATSAPP_ACCESS_TOKEN: z.string(),
    WHATSAPP_TEMPLATE_NAME: z.string(),
    WHATSAPP_TEMPLATE_NAME_AR: z.string().optional().default(""),
    WHATSAPP_WEBHOOK_VERIFY_TOKEN: z.string(),
    WHATSAPP_APP_SECRET: z.string(),

    // ── Object Storage (required from Phase 6) ──────
    STORAGE_BUCKET: z.string(),
    STORAGE_REGION: z.string(),
    STORAGE_ACCESS_KEY: z.string(),
    STORAGE_SECRET_KEY: z.string(),
  },
  runtimeEnv: {
    DATABASE_URL: process.env.DATABASE_URL,
    REDIS_URL: process.env.REDIS_URL,
    AUTH_SECRET: process.env.AUTH_SECRET,
    QR_SIGNING_SECRET: process.env.QR_SIGNING_SECRET,
    WHATSAPP_API_VERSION: process.env.WHATSAPP_API_VERSION,
    WHATSAPP_PHONE_NUMBER_ID: process.env.WHATSAPP_PHONE_NUMBER_ID,
    WHATSAPP_ACCESS_TOKEN: process.env.WHATSAPP_ACCESS_TOKEN,
    WHATSAPP_TEMPLATE_NAME: process.env.WHATSAPP_TEMPLATE_NAME,
    WHATSAPP_TEMPLATE_NAME_AR: process.env.WHATSAPP_TEMPLATE_NAME_AR,
    WHATSAPP_WEBHOOK_VERIFY_TOKEN: process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN,
    WHATSAPP_APP_SECRET: process.env.WHATSAPP_APP_SECRET,
    STORAGE_BUCKET: process.env.STORAGE_BUCKET,
    STORAGE_REGION: process.env.STORAGE_REGION,
    STORAGE_ACCESS_KEY: process.env.STORAGE_ACCESS_KEY,
    STORAGE_SECRET_KEY: process.env.STORAGE_SECRET_KEY,
    APP_BASE_URL: process.env.APP_BASE_URL,
  },
});
