import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { computeRefundTier } = await import("../refund-tier");

function summary(overrides: {
  status: string;
  deliveryMode: "pdf" | "print";
  totalCents?: number;
  designCount?: number;
  quantity?: number;
}) {
  return {
    order: {
      status: overrides.status,
      deliveryMode: overrides.deliveryMode,
      totalCents: overrides.totalCents ?? 3900,
      designCount: overrides.designCount ?? 50,
      quantity: overrides.quantity ?? 1,
    },
  } as never;
}

describe("computeRefundTier", () => {
  it("auto-approves a full refund before the printer is involved", () => {
    const decision = computeRefundTier({
      summary: summary({ status: "generating", deliveryMode: "print" }),
      reason: "customer_request_no_questions",
      alreadyRefundedCents: 0,
    });

    expect(decision.tier).toBe("full_pre_lulu");
    expect(decision.amountCents).toBe(3900);
    expect(decision.autoApprove).toBe(true);
  });

  it("keeps the PDF after a digital refund", () => {
    const decision = computeRefundTier({
      summary: summary({ status: "pdf_ready", deliveryMode: "pdf" }),
      reason: "customer_request_no_questions",
      alreadyRefundedCents: 0,
    });

    expect(decision.tier).toBe("full_digital");
    expect(decision.amountCents).toBe(3900);
  });

  it("subtracts Lulu production cost once a print job is in production", () => {
    const decision = computeRefundTier({
      summary: summary({ status: "in_production", deliveryMode: "print", totalCents: 5400 }),
      reason: "customer_request_no_questions",
      alreadyRefundedCents: 0,
      luluProductionCostCents: 900,
    });

    expect(decision.tier).toBe("partial_in_production");
    expect(decision.amountCents).toBe(4500);
    expect(decision.autoApprove).toBe(false);
  });

  it("never refunds more than the remaining balance", () => {
    const decision = computeRefundTier({
      summary: summary({ status: "failed", deliveryMode: "pdf", totalCents: 3900 }),
      reason: "other",
      alreadyRefundedCents: 3900,
    });

    expect(decision.amountCents).toBe(0);
  });
});
