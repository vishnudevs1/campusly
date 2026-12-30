export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { assertLaunchReady } = await import("./lib/grievance");
    assertLaunchReady();
  }
}
