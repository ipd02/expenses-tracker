import { describe, expect, it } from "vitest";
import { formatUnits, sum, toUnits } from "./money";

describe("money", () => {
  it("adds without float error", () => {
    expect(formatUnits(sum(["0.1", "0.2"]))).toBe("0.30");
    expect(formatUnits(sum(["1000000.05", "7"]))).toBe("1000007.05");
  });
  it("rounds half up for display", () => {
    expect(formatUnits(toUnits("1.005"))).toBe("1.01");
  });
  it("rejects anything that is not a plain decimal", () => {
    for (const bad of ["-1", "1e3", "", "1.23456"]) expect(() => toUnits(bad)).toThrow();
  });
});
