import { describe, expect, it } from "vitest";
import { buildColoringPromptMinimal, buildGenerationPlan, getPipelineRenderSettings } from "../index";

describe("buildGenerationPlan", () => {
  it("plans a one-page sample without print covers", () => {
    const plan = buildGenerationPlan({
      deliveryMode: "pdf",
      designCount: 30,
      jobKind: "sample",
      orderId: "ord_sample",
      sourceUploadIds: ["up_1"],
    });

    expect(plan.targetPages).toBe(1);
    expect(plan.pages).toHaveLength(1);
    expect(plan.pdf.coverPdfPath).toBeNull();
    expect(plan.pages[0]?.sourceUploadId).toBe("up_1");
    expect(plan.interiorPageCount).toBe(30);
  });

  it("cycles source uploads across a full print book and emits cover paths", () => {
    const plan = buildGenerationPlan({
      coverCount: 2,
      deliveryMode: "print",
      designCount: 3,
      jobKind: "full_book",
      orderId: "ord_print",
      sourceUploadIds: ["up_a", "up_b"],
    });

    expect(plan.targetPages).toBe(3);
    expect(plan.pages.map((page) => page.sourceUploadId)).toEqual(["up_a", "up_b", "up_a"]);
    expect(plan.pdf.coverPdfPaths).toEqual([
      "orders/ord_print/pdf/covers/1.pdf",
      "orders/ord_print/pdf/covers/2.pdf",
    ]);
    expect(plan.interiorPageCount).toBe(6);
  });
});

describe("pipeline prompts and settings", () => {
  it("keeps Gemini as the only provider", () => {
    const settings = getPipelineRenderSettings("print", "full_book");
    expect(settings.provider).toBe("gemini");
    expect(settings.fallbackProvider).toBeNull();
    expect(settings.imageSize).toBe("4K");
  });

  it("uses the production minimal coloring prompt", () => {
    const prompt = buildColoringPromptMinimal();
    expect(prompt).toContain("black-and-white line drawing");
    expect(prompt).toContain("closed contours");
  });
});
