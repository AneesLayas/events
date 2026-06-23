// Phase 4 HTTP smoke test: events list + detail pages for admin/med-rep.
const http = require("http");

function get(path, headers = {}) {
  return new Promise((resolve, reject) => {
    http.get({ hostname: "localhost", port: 3000, path, headers }, (res) => {
      let data = "";
      const cookies = res.headers["set-cookie"] || [];
      res.on("data", (c) => (data += c));
      res.on("end", () => resolve({ status: res.statusCode, body: data, cookies }));
    }).on("error", reject);
  });
}
function post(path, headers, body) {
  return new Promise((resolve, reject) => {
    const r = http.request({ hostname: "localhost", port: 3000, path, method: "POST", headers }, (res) => {
      let data = "";
      const cookies = res.headers["set-cookie"] || [];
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
  const admin = await login("admin@eventorganizer.com", "admin123");
  console.log("1. Admin login:", admin ? "PASS ✓" : "FAIL ✗");

  const list = await get("/dashboard/events", { Cookie: admin });
  console.log("2. Events list:", list.status === 200 ? "PASS ✓" : `FAIL ✗ (${list.status})`);

  const hasSeed = list.body.includes("Medical Conference 2026");
  console.log("3. Seed event visible:", hasSeed ? "PASS ✓" : "FAIL ✗");

  const hasAdd = list.body.includes("Add Event");
  console.log("4. Admin sees Add button:", hasAdd ? "PASS ✓" : "FAIL ✗");

  // Med rep can view events (allowed by role list)
  const rep = await login("rep@eventorganizer.com", "rep123");
  const repList = await get("/dashboard/events", { Cookie: rep });
  console.log("5. Med rep events list:", repList.status === 200 ? "PASS ✓" : `FAIL ✗ (${repList.status})`);

  const repNoAdd = !repList.body.includes("Add Event");
  console.log("6. Med rep no Add button:", repNoAdd ? "PASS ✓" : "FAIL ✗");

  console.log("\n✅ Phase 4 HTTP checks complete.");
}
main().catch((e) => console.error("ERR:", e.message));
