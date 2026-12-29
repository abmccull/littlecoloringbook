import { describe, expect, it } from "vitest";
import { renderLifecycleEmail } from "../index";
import { computeNextSendAt, getLastStep, getSequenceStep, renderSequenceEmail } from "../sequences";

const baseInput = {
  template: "pdf-ready" as const,
  to: "parent@example.com",
  portalUrl: "https://littlecolorbook.com/order/tok_123",
  orderId: "ord_123",
  offerTitle: "50 Pages",
  designCount: 50,
  deliveryMode: "pdf" as const,
  customerFirstName: "Maya",
  childFirstName: "Liam",
};

describe("renderLifecycleEmail", () => {
  it("renders a PDF-ready message with escaped customer content", () => {
    const payload = renderLifecycleEmail({
      ...baseInput,
      customerFirstName: `Maya <script>alert(1)</script>`,
    });

    expect(payload.subject.length).toBeGreaterThan(0);
    expect(payload.html).toContain("Maya &lt;script&gt;alert(1)&lt;/script&gt;");
    expect(payload.html).not.toContain("<script>alert(1)</script>");
    expect(payload.text).toContain("Maya");
    expect(payload.html).toContain(baseInput.portalUrl);
  });

  it("covers every lifecycle template", () => {
    const templates = [
      "order-paid",
      "order-processing",
      "review-required",
      "pdf-ready",
      "print-submitted",
      "order-shipped",
      "order-delivered",
      "account-welcome",
    ] as const;

    for (const template of templates) {
      const payload = renderLifecycleEmail({ ...baseInput, template });
      expect(payload.subject).toBeTruthy();
      expect(payload.html).toContain("<html");
      expect(payload.text.length).toBeGreaterThan(20);
    }
  });
});

describe("sequence emails", () => {
  it("renders welcome step 1 and escapes HTML names", () => {
    const rendered = renderSequenceEmail("welcome", 1, {
      firstName: `<img src=x onerror=alert(1)>`,
      email: "parent@example.com",
      sampleUrl: "https://littlecolorbook.com/sample/tok",
      accountUrl: "https://littlecolorbook.com/account",
      shopUrl: "https://littlecolorbook.com/create",
      supportEmail: "support@littlecolorbook.com",
    });

    expect(rendered?.subject).toBe("Your sample page is ready");
    expect(rendered?.html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(rendered?.html).not.toContain("<img src=x onerror=alert(1)>");
    expect(rendered?.text).toContain("Hi <img src=x onerror=alert(1)>,");
  });

  it("returns null for unknown steps and computes the next send time", () => {
    expect(getSequenceStep("welcome", 99)).toBeNull();
    expect(renderSequenceEmail("welcome", 99, {
      email: "parent@example.com",
      accountUrl: "https://littlecolorbook.com/account",
      shopUrl: "https://littlecolorbook.com/create",
      supportEmail: "support@littlecolorbook.com",
    })).toBeNull();

    const enrolledAt = new Date("2026-04-21T00:00:00.000Z");
    const next = computeNextSendAt("welcome", 1, enrolledAt);
    expect(next?.toISOString()).toBe(enrolledAt.toISOString());
    expect(getLastStep("welcome")).toBeGreaterThan(1);
  });
});
