import { vi } from "vitest";

vi.mock("@littlecolorbook/pdf-templates", () => ({
  getTrim: () => ({ widthIn: 8.5, heightIn: 11, bleedIn: 0.125, safeIn: 0.25 }),
  getSpineWidth: () => 0.2,
  ensurePageCountParity: (pageCount: number) => (pageCount % 2 === 0 ? pageCount : pageCount + 1),
}));
