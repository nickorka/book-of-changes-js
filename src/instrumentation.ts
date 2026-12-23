/**
 * Next.js instrumentation hook - runs once when the server starts.
 *
 * Fail-fast configuration check: if the required Snowflake credentials are
 * missing from .env / environment, the server exits immediately with a clear
 * error listing every missing variable (production behaviour chosen for this
 * migration; see README - "Fail fast").
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { loadConfig } = await import("./server/config");
    try {
      loadConfig();
      console.log(
        "[boc] Snowflake configuration loaded from environment (.env)."
      );
    } catch (err) {
      console.error("[boc] Startup failed:", (err as Error).message);
      process.exit(1);
    }
  }
}
