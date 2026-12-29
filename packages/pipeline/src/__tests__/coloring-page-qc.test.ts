import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { assertColoringPageQC } from "../coloring-page-qc";

async function pngFromRgb(width: number, height: number, paint: (x: number, y: number) => [number, number, number]) {
  const pixels = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [r, g, b] = paint(x, y);
      const offset = (y * width + x) * 3;
      pixels[offset] = r;
      pixels[offset + 1] = g;
      pixels[offset + 2] = b;
    }
  }
  return sharp(pixels, { raw: { width, height, channels: 3 } }).png().toBuffer();
}

describe("assertColoringPageQC", () => {
  it("accepts clean black line art on white paper", async () => {
    const buffer = await pngFromRgb(256, 256, (x, y) => {
      const onLine = (x === 32 && y >= 32 && y <= 96) || (y === 32 && x >= 32 && x <= 96);
      return onLine ? [0, 0, 0] : [255, 255, 255];
    });

    const result = await assertColoringPageQC(buffer);
    expect(result.ok).toBe(true);
    expect(result.violations).toEqual([]);
  });

  it("flags color, gray wash, and solid black fills", async () => {
    const colorBuffer = await pngFromRgb(64, 64, () => [220, 40, 40]);
    const grayBuffer = await pngFromRgb(64, 64, () => [140, 140, 140]);
    const blackBuffer = await pngFromRgb(64, 64, () => [0, 0, 0]);

    expect((await assertColoringPageQC(colorBuffer)).violations).toContain("color_present");
    expect((await assertColoringPageQC(grayBuffer)).violations).toContain("gray_wash_present");
    expect((await assertColoringPageQC(blackBuffer)).violations).toContain("solid_black_region_present");
  });
});
