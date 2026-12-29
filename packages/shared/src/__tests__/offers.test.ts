import { describe, expect, it } from "vitest";
import {
  defaultOfferCode,
  findOfferByCode,
  getNormalizedOrderQuantity,
  getOfferByCode,
  getOfferSubtotalForQuantity,
  getPrintAdditionalCopyCents,
  getPrintBundleQuantity,
  normalizePrintBundleCode,
} from "../offers";

describe("offer catalog", () => {
  it("returns the matching offer for a known code", () => {
    expect(findOfferByCode("pdf-50")?.subtotalCents).toBe(3900);
    expect(getOfferByCode("print-100").format).toBe("print");
  });

  it("does not invent a catalog match for unknown codes", () => {
    expect(findOfferByCode("pdf-12")).toBeUndefined();
    expect(getOfferByCode("pdf-12").code).toBe(defaultOfferCode);
  });
});

describe("print quantity and pricing", () => {
  it("normalizes known bundle codes and rejects unknown ones", () => {
    expect(normalizePrintBundleCode("set-of-3")).toBe("set-of-3");
    expect(normalizePrintBundleCode("set-of-9")).toBeNull();
    expect(getPrintBundleQuantity("set-of-2")).toBe(2);
  });

  it("forces PDF and sample orders to quantity 1", () => {
    expect(getNormalizedOrderQuantity({ format: "pdf", quantity: 4 })).toBe(1);
    expect(getNormalizedOrderQuantity({ format: "sample", quantity: 3 })).toBe(1);
  });

  it("uses bundle quantity ahead of a raw print quantity", () => {
    expect(
      getNormalizedOrderQuantity({
        format: "print",
        quantity: 1,
        bundleSelection: "set-of-5",
      }),
    ).toBe(5);
  });

  it("charges additional print copies at the print-minus-PDF delta", () => {
    expect(getPrintAdditionalCopyCents("print-30")).toBe(4900 - 2499);
    expect(getOfferSubtotalForQuantity("print-30", { quantity: 1 })).toBe(4900);
    expect(getOfferSubtotalForQuantity("print-30", { quantity: 3 })).toBe(4900 + 2 * (4900 - 2499));
    expect(getOfferSubtotalForQuantity("pdf-30", { quantity: 4 })).toBe(2499);
  });
});
