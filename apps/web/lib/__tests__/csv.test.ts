import { describe, expect, it } from "vitest";
import { rowsToCsv } from "../csv";

describe("rowsToCsv", () => {
  it("quotes values with commas and escapes embedded quotes", () => {
    const csv = rowsToCsv(
      [{ name: 'Ava "Ace"', note: "likes cats, dogs" }],
      ["name", "note"],
    );

    expect(csv).toBe('name,note\r\n"Ava ""Ace""","likes cats, dogs"\r\n');
  });

  it("neutralizes spreadsheet formulas", () => {
    const csv = rowsToCsv([{ email: "=cmd|' /C calc'!A0" }], ["email"]);
    expect(csv).toContain("'=cmd|' /C calc'!A0");
  });
});
