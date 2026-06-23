import { env } from "@/env.mjs";
import { logger } from "@/lib/logger";

/**
 * WhatsApp Cloud API sender.
 *
 * ASSUMPTION (§11): When real Meta credentials are configured (non-placeholder),
 * sends via the official Graph API. Otherwise, runs in MOCK mode that simulates
 * success and returns a fake wamid — so dispatch can be tested end-to-end locally.
 *
 * The Meta API version is NOT hardcoded — read from WHATSAPP_API_VERSION (§1).
 */

export interface SendResult {
  success: boolean;
  wamid?: string;
  error?: string;
  errorCode?: string;
}

export interface SendMessageInput {
  to: string; // E.164 number
  templateName: string;
  languageCode: "en" | "ar";
  doctorName: string;
  dateLabel: string;
  qrMediaId?: string; // uploaded QR media ID (header image)
}

export async function sendWhatsAppMessage(input: SendMessageInput): Promise<SendResult> {
  const isMock =
    !env.WHATSAPP_ACCESS_TOKEN ||
    env.WHATSAPP_ACCESS_TOKEN === "placeholder";

  if (isMock) {
    return mockSend(input);
  }
  return realSend(input);
}

async function mockSend(input: SendMessageInput): Promise<SendResult> {
  // Simulate network latency
  await new Promise((r) => setTimeout(r, 200));
  const wamid = `mock_wamid_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  logger.info({ to: input.to, wamid }, "[mock-whatsapp] message sent");
  return { success: true, wamid };
}

async function realSend(input: SendMessageInput): Promise<SendResult> {
  const url = `https://graph.facebook.com/${env.WHATSAPP_API_VERSION}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;

  const body: Record<string, unknown> = {
    messaging_product: "whatsapp",
    to: input.to.replace("+", ""),
    type: "template",
    template: {
      name: input.templateName,
      language: { code: input.languageCode },
      components: [
        ...(input.qrMediaId
          ? [{
              type: "header",
              parameters: [{ type: "image", image: { id: input.qrMediaId } }],
            }]
          : []),
        {
          type: "body",
          parameters: [
            { type: "text", text: input.doctorName },
            { type: "text", text: input.dateLabel },
          ],
        },
      ],
    },
  };

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const data = await res.json();

    if (!res.ok) {
      const errCode = data?.error?.code?.toString();
      const errMsg = data?.error?.message || `HTTP ${res.status}`;
      logger.error({ errCode, errMsg, to: input.to }, "[whatsapp] send failed");
      return { success: false, error: errMsg, errorCode: errCode };
    }

    const wamid = data?.messages?.[0]?.id;
    return { success: true, wamid };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Network error";
    logger.error({ error: msg, to: input.to }, "[whatsapp] network error");
    return { success: false, error: msg };
  }
}
