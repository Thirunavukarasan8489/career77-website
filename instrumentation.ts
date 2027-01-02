export async function register() {
  // In development the website opens with any settings. They are checked when a page needs them.
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NODE_ENV === "production") {
    const { validateEnv } = await import("@/config/env");
    validateEnv();
  }
}
