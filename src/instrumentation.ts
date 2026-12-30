const jobs = globalThis as unknown as { campusJobTimer?: ReturnType<typeof setInterval> };

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { assertLaunchReady } = await import("./lib/grievance");
    const { uploadSigningReady } = await import("./lib/signing-key");
    assertLaunchReady();
    if (!uploadSigningReady()) {
      throw new Error("Production requires UPLOAD_SIGNING_KEY unless APP_STAGE=preview");
    }
    if (process.env.NEXT_PHASE !== "phase-production-build" && !jobs.campusJobTimer) {
      jobs.campusJobTimer = setInterval(() => {
        void import("./lib/jobs")
          .then(({ drainJobs }) => drainJobs(8, { pollNotices: false }))
          .catch(() => undefined);
      }, 15_000);
      jobs.campusJobTimer.unref?.();
    }
  }
}
