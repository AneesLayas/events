// Phase 10 test: i18n dictionaries load, RTL direction logic, error boundary present.
const fs = require("fs");
const path = require("path");

const messagesDir = path.join(__dirname, "..", "messages");

let pass = 0, fail = 0;
const check = (name, ok) => {
  if (ok) { pass++; console.log(`PASS ✓ ${name}`); }
  else { fail++; console.log(`FAIL ✗ ${name}`); }
};

// 1. English messages load and have expected keys
const en = JSON.parse(fs.readFileSync(path.join(messagesDir, "en.json"), "utf8"));
check("EN: has nav.dashboard", en.nav?.dashboard === "Dashboard");
check("EN: has scan.title", typeof en.scan?.title === "string");
check("EN: has dashboard.checkInRate", typeof en.dashboard?.checkInRate === "string");

// 2. Arabic messages load with same structure
const ar = JSON.parse(fs.readFileSync(path.join(messagesDir, "ar.json"), "utf8"));
check("AR: has nav.dashboard", typeof ar.nav?.dashboard === "string");
check("AR: has scan.title", typeof ar.scan?.title === "string");
check("AR: contains Arabic text", /[\u0600-\u06FF]/.test(ar.scan.title));

// 3. Key parity: both have the same keys
function getKeys(obj, prefix = "") {
  let keys = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object") keys.push(...getKeys(v, full));
    else keys.push(full);
  }
  return keys.sort();
}
const enKeys = getKeys(en);
const arKeys = getKeys(ar);
check("Key parity EN/AR", JSON.stringify(enKeys) === JSON.stringify(arKeys));

// 4. RTL direction logic
const dirFor = (locale) => (locale === "ar" ? "rtl" : "ltr");
check("RTL for Arabic", dirFor("ar") === "rtl");
check("LTR for English", dirFor("en") === "ltr");

// 5. Error boundary files exist
const errorBoundary = fs.existsSync(path.join(__dirname, "..", "src", "app", "error.tsx"));
check("Error boundary exists", errorBoundary);
const globalError = fs.existsSync(path.join(__dirname, "..", "src", "app", "global-error.tsx"));
check("Global error boundary exists", globalError);
const notFound = fs.existsSync(path.join(__dirname, "..", "src", "app", "not-found.tsx"));
check("Not-found page exists", notFound);

// 6. Instrumentation (unhandled rejection logging)
const instrumentation = fs.existsSync(path.join(__dirname, "..", "src", "instrumentation.ts"));
check("Instrumentation (global error handlers) exists", instrumentation);

// 7. PWA manifest
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "public", "manifest.json"), "utf8"));
check("PWA manifest has name", !!manifest.name);
check("PWA manifest start_url is /scan", manifest.start_url === "/scan");
check("PWA manifest is standalone", manifest.display === "standalone");

// 8. Translation placeholder interpolation
function interpolate(str, params) {
  let r = str;
  for (const [k, v] of Object.entries(params)) r = r.replace(`{${k}}`, v);
  return r;
}
check("EN welcome interpolates name", interpolate(en.dashboard.welcome, { name: "Ahmed" }) === "Welcome, Ahmed");
check("AR welcome interpolates name", interpolate(ar.dashboard.welcome, { name: "أحمد" }).includes("أحمد"));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail > 0 ? 1 : 0);
