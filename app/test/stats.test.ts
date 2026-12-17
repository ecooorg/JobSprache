import { describe, expect, it } from "vitest";
import { median } from "../src/stats";

describe("median", () => {
  it("returns the middle value for odd sample sizes", () => {
    expect(median([9, 1, 5])).toBe(5);
  });
  it("averages the two middle values for even sample sizes", () => {
    expect(median([2635, 946, 1637, 1050, 1726, 1519])).toBe(1578);
  });
  it("does not mutate the input and handles empty samples", () => {
    const values = [3, 1, 2, 4];
    expect(median(values)).toBe(2.5);
    expect(values).toEqual([3, 1, 2, 4]);
    expect(median([])).toBeNull();
  });
});
