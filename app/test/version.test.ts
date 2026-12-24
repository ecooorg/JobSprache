import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("version", () => {
  it("is one SemVer value in the root VERSION file", () => {
    expect(read("../../VERSION")).toMatch(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)\n$/);
  });

  it("has no second carrier", () => {
    const lock = JSON.parse(read("../package-lock.json"));
    expect([JSON.parse(read("../package.json")).version, lock.version, lock.packages[""].version]).toEqual([undefined, undefined, undefined]);
    expect(existsSync(new URL("../../CHANGELOG.md", import.meta.url))).toBe(false);
  });
});
