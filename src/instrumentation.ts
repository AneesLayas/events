/**
 * Next.js instrumentation — runs once on server startup.
 * Registers global handlers for unhandled rejections and exceptions
 * so they are logged (via pino) instead of crashing silently.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    process.on("unhandledRejection", (reason) => {
      // eslint-disable-next-line no-console
      console.error("[unhandledRejection]", reason);
    });

    process.on("uncaughtException", (err) => {
      // eslint-disable-next-line no-console
      console.error("[uncaughtException]", err);
    });
  }
}
