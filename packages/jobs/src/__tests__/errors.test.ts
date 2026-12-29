import { describe, expect, it } from "vitest";
import { JobRunnerError, isJobRunnerError } from "../errors";

describe("JobRunnerError", () => {
  it("carries HTTP status and optional details", () => {
    const error = new JobRunnerError("missing uploads", 409, { orderId: "ord_1" });
    expect(error.status).toBe(409);
    expect(error.details).toEqual({ orderId: "ord_1" });
    expect(isJobRunnerError(error)).toBe(true);
    expect(isJobRunnerError(new Error("nope"))).toBe(false);
  });
});
