import { afterEach, describe, expect, it, vi } from "vitest";
import { getAppUrlEnv } from "../env";
import { extractGeneratedImage } from "../gemini";
import { generateId } from "../ids";
import { estimateLuluBookCostCents, estimateLuluBookProductionCents } from "../lulu-cost";
import { estimateInteriorPageCount } from "../order";
import { getCoverDesign, normalizeCoverStyle } from "../cover-designs";
import { normalizeCopyNames } from "../personalization";
import { asRecord } from "../records";
import { buildAssetPath, sanitizeObjectName } from "../storage";

describe("order and print helpers", () => {
  it("pads interior page counts to an even number after adding front matter", () => {
    expect(estimateInteriorPageCount(1)).toBe(4);
    expect(estimateInteriorPageCount(30)).toBe(32);
    expect(estimateInteriorPageCount(0)).toBe(4);
  });

  it("estimates Lulu production cost from the quoted linear model", () => {
    expect(estimateLuluBookProductionCents(0)).toBe(0);
    expect(estimateLuluBookProductionCents(30)).toBe(Math.round(668 + (37 * 30) / 10));
    expect(estimateLuluBookCostCents(30, 2)).toBe((estimateLuluBookProductionCents(30) + 75) * 2);
    expect(estimateLuluBookCostCents(30, 0)).toBe(0);
  });
});

describe("personalization and covers", () => {
  it("maps legacy cover ids onto the premium catalog", () => {
    expect(normalizeCoverStyle("adventure")).toBe("adventure-map");
    expect(normalizeCoverStyle("unknown-style")).toBe("signature-linen");
    expect(getCoverDesign("pet-best-friend-club").motif).toBe("pet-club");
  });

  it("trims copy names and drops empty lists", () => {
    expect(normalizeCopyNames(["  Mila  ", "", null], 3)).toEqual(["Mila", null, null]);
    expect(normalizeCopyNames(["", "  "], 2)).toBeNull();
  });
});

describe("Gemini payload parsing", () => {
  it("extracts inline image data from camelCase or snake_case payloads", () => {
    expect(
      extractGeneratedImage({
        candidates: [{ content: { parts: [{ inlineData: { data: "abc", mimeType: "image/png" } }] } }],
      }),
    ).toEqual({ data: "abc", mimeType: "image/png" });

    expect(
      extractGeneratedImage({
        candidates: [{ content: { parts: [{ inline_data: { data: "xyz", mime_type: "image/jpeg" } }] } }],
      }),
    ).toEqual({ data: "xyz", mimeType: "image/jpeg" });
  });

  it("throws the model text when no image is returned", () => {
    expect(() =>
      extractGeneratedImage({
        candidates: [{ content: { parts: [{ text: "blocked by safety filter" }] } }],
      }),
    ).toThrow("blocked by safety filter");
  });
});

describe("storage and id helpers", () => {
  it("sanitizes upload names and joins object paths", () => {
    expect(sanitizeObjectName(" Family Photo!!.JPG ")).toBe("family-photo-.jpg");
    expect(sanitizeObjectName("***")).toBe("uploaded-file");
    expect(buildAssetPath(["orders", "/abc/", "pages/1"])).toBe("orders/abc/pages/1");
  });

  it("creates prefixed ids and narrows unknown records", () => {
    expect(generateId("ord")).toMatch(/^ord_[0-9a-f]{32}$/);
    expect(asRecord({ ok: true })).toEqual({ ok: true });
    expect(asRecord(null)).toBeNull();
  });
});

describe("APP_URL production checks", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("allows http loopback URLs used by local next start and smoke tests", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("APP_URL", "http://127.0.0.1:3100");
    expect(getAppUrlEnv().appUrl).toBe("http://127.0.0.1:3100");
  });

  it("rejects non-https APP_URL values on public hosts in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("APP_URL", "http://littlecolorbook.com");
    expect(() => getAppUrlEnv()).toThrow("APP_URL must use https:// in production");
  });
});
