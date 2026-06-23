// Phase 7 webhook test (using fetch). GET verification, POST signature, status correlation.
const crypto = require("crypto");
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

const APP_SECRET = process.env.WHATSAPP_APP_SECRET || "placeholder";
const VERIFY_TOKEN = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || "placeholder";
const BASE = "http://localhost:3000";

function sign(body) {
  return "sha256=" + crypto.createHmac("sha256", APP_SECRET).update(body).digest("hex");
}

async function main() {
  let pass = 0, fail = 0;
  const check = (name, ok) => {
    if (ok) { pass++; console.log(`PASS ✓ ${name}`); }
    else { fail++; console.log(`FAIL ✗ ${name}`); }
  };

  // 1. GET verification with correct token
  const verifyOk = await fetch(
    `${BASE}/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=${VERIFY_TOKEN}&hub.challenge=test123`
  );
  const verifyText = await verifyOk.text();
  check("GET verification echoes challenge", verifyOk.status === 200 && verifyText === "test123");

  // 2. GET verification with wrong token → 403
  const verifyBad = await fetch(
    `${BASE}/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=test123`
  );
  check("GET rejects wrong token", verifyBad.status === 403);

  // 3. POST with valid signature
  const payload = {
    object: "whatsapp_business_account",
    entry: [{
      id: "123",
      changes: [{
        field: "message_template_status_update",
        value: {
          messaging_product: "whatsapp",
          statuses: [{
            id: "wamid_phase7_test",
            status: "delivered",
            timestamp: String(Math.floor(Date.now() / 1000)),
          }],
        },
      }],
    }],
  };
  const body = JSON.stringify(payload);
  const postOk = await fetch(`${BASE}/api/webhooks/whatsapp`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Hub-Signature-256": sign(body) },
    body,
  });
  check("POST with valid signature → 200", postOk.status === 200);

  // 4. POST with invalid signature → 401
  const postBad = await fetch(`${BASE}/api/webhooks/whatsapp`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Hub-Signature-256": "sha256=invalidsignature" },
    body,
  });
  check("POST with invalid signature → 401", postBad.status === 401);

  // 5. Status correlation: create attendance with wamid, send "delivered" webhook
  const event = await prisma.event.findUnique({ where: { id: "sample-event-001" } });
  // Use a fresh doctor to avoid unique-constraint collisions with seed data
  const testDoctor = await prisma.doctor.create({
    data: { name: "Webhook Test Doc", whatsappNumber: "+218918000077", whatsappOptIn: true, optInRecordedAt: new Date() },
  });
  const attendance = await prisma.eventAttendance.create({
    data: {
      doctorId: testDoctor.id,
      eventId: event.id,
      attendanceDate: new Date("2026-07-16T00:00:00Z"),
      qrToken: "test_token_" + Date.now(),
      status: "SENT",
      whatsappMessageId: "wamid_phase7_test",
      sentAt: new Date(),
    },
  });

  // Re-send the delivered webhook
  await fetch(`${BASE}/api/webhooks/whatsapp`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Hub-Signature-256": sign(body) },
    body,
  });
  await new Promise((r) => setTimeout(r, 1000));

  const updated = await prisma.eventAttendance.findUnique({ where: { id: attendance.id } });
  check("Webhook updates status to DELIVERED", updated.status === "DELIVERED" && !!updated.deliveredAt);

  // 6. Send "read" status → updates to READ
  const readPayload = {
    object: "whatsapp_business_account",
    entry: [{ id: "123", changes: [{ field: "messages", value: { messaging_product: "whatsapp", statuses: [{ id: "wamid_phase7_test", status: "read", timestamp: String(Math.floor(Date.now() / 1000)) }] } }] }],
  };
  const readBody = JSON.stringify(readPayload);
  await fetch(`${BASE}/api/webhooks/whatsapp`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Hub-Signature-256": sign(readBody) },
    body: readBody,
  });
  await new Promise((r) => setTimeout(r, 1000));

  const afterRead = await prisma.eventAttendance.findUnique({ where: { id: attendance.id } });
  check("Webhook updates status to READ", afterRead.status === "READ" && !!afterRead.readAt);

  // Cleanup
  await prisma.eventAttendance.delete({ where: { id: attendance.id } });
  await prisma.doctor.delete({ where: { id: testDoctor.id } });

  console.log(`\n${pass} passed, ${fail} failed`);
  await prisma.$disconnect();
  process.exit(fail > 0 ? 1 : 0);
}

main().catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
