// Phase 3 HTTP smoke test: login as admin & viewer, verify doctors page access.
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
    const r = http.request(
      { hostname: "localhost", port: 3000, path, method: "POST", headers },
      (res) => {
        let data = "";
        const cookies = res.headers["set-cookie"] || [];
        res.on("data", (c) => (data += c));
        res.on("end", () => resolve({ status: res.statusCode, body: data, cookies }));
      }
    );
    r.on("error", reject);
    if (body) r.write(body);
    r.end();
  });
}

async function login(email, password) {
  const csrf = await get("/api/auth/csrf");
  const csrfToken = JSON.parse(csrf.body).csrfToken;
  const cookieStr = csrf.cookies.map((c) => c.split(";")[0]).join("; ");
  const loginBody = new URLSearchParams({
    email,
    password,
    csrfToken,
    callbackUrl: "/dashboard",
    json: "true",
  }).toString();
  const login = await post(
    "/api/auth/callback/credentials",
    { "Content-Type": "application/x-www-form-urlencoded", Cookie: cookieStr },
    loginBody
  );
  const sc = login.cookies.find((c) => c.includes("session-token"));
  return sc ? sc.split(";")[0] : null;
}

async function main() {
  const adminCookie = await login("admin@eventorganizer.com", "admin123");
  console.log("1. Admin login:", adminCookie ? "PASS ✓" : "FAIL ✗");

  const dash = await get("/dashboard/doctors", { Cookie: adminCookie });
  console.log("2. Admin doctors page:", dash.status === 200 ? "PASS ✓" : `FAIL ✗ (${dash.status})`);

  const session = await get("/api/auth/session", { Cookie: adminCookie });
  const sess = JSON.parse(session.body);
  console.log("3. Admin role in session:", sess.user.role === "ADMIN" ? "PASS ✓" : "FAIL ✗");

  // Doctors table should contain seeded data
  const hasSeed = dash.body.includes("Dr. Ahmed Benali");
  console.log("4. Seed doctors visible:", hasSeed ? "PASS ✓" : "FAIL ✗");

  const viewerCookie = await login("viewer@eventorganizer.com", "viewer123");
  const viewerDash = await get("/dashboard/doctors", { Cookie: viewerCookie });
  console.log("5. Viewer doctors page:", viewerDash.status === 200 ? "PASS ✓" : `FAIL ✗ (${viewerDash.status})`);

  // Viewer should NOT see Add/Edit/Delete buttons (isAdmin=false)
  const viewerNoEdit = !viewerDash.body.includes(">Edit<");
  console.log("6. Viewer has no edit controls:", viewerNoEdit ? "PASS ✓" : "FAIL ✗");

  console.log("\n✅ Phase 3 HTTP checks complete.");
}

main().catch((e) => console.error("ERR:", e.message));
