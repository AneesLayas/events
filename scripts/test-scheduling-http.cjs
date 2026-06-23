// Phase 5 HTTP smoke test: event detail page renders roster & staff panels.
const http = require("http");
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

function get(path, headers = {}) {
  return new Promise((resolve, reject) => {
    http.get({ hostname: "localhost", port: 3000, path, headers }, (res) => {
      let data = ""; const cookies = res.headers["set-cookie"] || [];
      res.on("data", (c) => (data += c));
      res.on("end", () => resolve({ status: res.statusCode, body: data, cookies }));
    }).on("error", reject);
  });
}
function post(path, headers, body) {
  return new Promise((resolve, reject) => {
    const r = http.request({ hostname: "localhost", port: 3000, path, method: "POST", headers }, (res) => {
      let data = ""; const cookies = res.headers["set-cookie"] || [];
      res.on("data", (c) => (data += c));
      res.on("end", () => resolve({ status: res.statusCode, body: data, cookies }));
    });
    r.on("error", reject);
    if (body) r.write(body);
    r.end();
  });
}
async function login(email, password) {
  const csrf = await get("/api/auth/csrf");
  const csrfToken = JSON.parse(csrf.body).csrfToken;
  const cookieStr = csrf.cookies.map((c) => c.split(";")[0]).join("; ");
  const loginBody = new URLSearchParams({ email, password, csrfToken, callbackUrl: "/dashboard", json: "true" }).toString();
  const login = await post("/api/auth/callback/credentials", { "Content-Type": "application/x-www-form-urlencoded", Cookie: cookieStr }, loginBody);
  const sc = login.cookies.find((c) => c.includes("session-token"));
  return sc ? sc.split(";")[0] : null;
}

async function main() {
  // Get the seeded event id
  const event = await prisma.event.findUnique({ where: { id: "sample-event-001" } });

  const admin = await login("admin@eventorganizer.com", "admin123");
  const detail = await get(`/dashboard/events/${event.id}`, { Cookie: admin });
  console.log("1. Event detail loads:", detail.status === 200 ? "PASS ✓" : `FAIL ✗ (${detail.status})`);

  console.log("2. Roster tab present:", detail.body.includes("Roster") ? "PASS ✓" : "FAIL ✗");
  console.log("3. Staff tab present:", detail.body.includes("Staff") ? "PASS ✓" : "FAIL ✗");
  console.log("4. Schedule form (admin):", detail.body.includes("<option") ? "PASS ✓" : "FAIL ✗");

  // Seed data has Dr. Ahmed Benali on Jul 15
  console.log("5. Seeded doctor in roster:", detail.body.includes("Dr. Ahmed Benali") ? "PASS ✓" : "FAIL ✗");

  // Med rep sees event but no schedule form
  const rep = await login("rep@eventorganizer.com", "rep123");
  const repDetail = await get(`/dashboard/events/${event.id}`, { Cookie: rep });
  const repNoForm = !repDetail.body.includes("<option");
  console.log("6. Med rep no schedule form:", repNoForm ? "PASS ✓" : "FAIL ✗");

  console.log("\n✅ Phase 5 HTTP checks complete.");
  await prisma.$disconnect();
}
main().catch(async (e) => { console.error("ERR:", e.message); await prisma.$disconnect(); });
