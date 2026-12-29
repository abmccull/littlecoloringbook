import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));
vi.mock("@littlecolorbook/db", () => ({
  enqueueProcessingJob: vi.fn(),
  isDatabaseConfigured: vi.fn(),
}));

describe("authorizeInternalJobRequest", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("rejects missing or mismatched secrets", async () => {
    vi.stubEnv("CRON_SECRET", "expected-secret");
    vi.stubEnv("NODE_ENV", "production");
    const { authorizeInternalJobRequest } = await import("../internal-jobs");

    const missing = authorizeInternalJobRequest(new NextRequest("http://localhost/api/internal/jobs/process-sample"));
    const wrong = authorizeInternalJobRequest(
      new NextRequest("http://localhost/api/internal/jobs/process-sample", {
        headers: { authorization: "Bearer wrong-secret" },
      }),
    );

    expect(missing?.status).toBe(401);
    expect(wrong?.status).toBe(401);
  });

  it("accepts a matching bearer token", async () => {
    vi.stubEnv("CRON_SECRET", "expected-secret");
    const { authorizeInternalJobRequest } = await import("../internal-jobs");

    const result = authorizeInternalJobRequest(
      new NextRequest("http://localhost/api/internal/jobs/process-sample", {
        headers: { authorization: "Bearer expected-secret" },
      }),
    );

    expect(result).toBeNull();
  });
});
