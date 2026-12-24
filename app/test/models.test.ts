// The project's keys give access to two models only; no other one may be configured for dialogue.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cascade, MODELS } from "../src/gemini";

describe("Gemini models", () => {
  const read = (path: string) => readFileSync(path, "utf8");

  it("are the two available ones, in the Worker configuration and in CI", () => {
    const lists = [
      ...[...read("wrangler.toml").matchAll(/^MODEL_CASCADE_\w+ = "([^"]*)"/gm)],
      ...[...read("../.github/workflows/ci.yml").matchAll(/^\s*MODELS: (\S+)/gm)],
    ].map((match) => cascade(match[1]));
    expect(lists.length).toBeGreaterThan(2);
    for (const list of lists) expect(list).toEqual(MODELS);
  });
});
