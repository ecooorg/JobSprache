import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("../../", import.meta.url));
const docs = readdirSync(resolve(root, "docs")).filter((name) => name.endsWith(".md"));

describe("documentation", () => {
  it("lists every document in the AGENTS.md map", () => {
    const agents = readFileSync(resolve(root, "AGENTS.md"), "utf8");
    expect(["NEXT.md", ...docs.map((name) => `docs/${name}`)].filter((file) => !agents.includes(`](${file})`))).toEqual([]);
  });

  it("has no README beside AGENTS.md", () => {
    expect(existsSync(resolve(root, "README.md"))).toBe(false);
  });

  it("has no broken relative links", () => {
    const broken = ["AGENTS.md", "NEXT.md", ...docs.map((name) => `docs/${name}`)].flatMap((file) =>
      [...readFileSync(resolve(root, file), "utf8").matchAll(/\]\((?![a-z]+:|#)([^)#]+)/g)]
        .filter(([, target]) => !existsSync(resolve(root, dirname(file), target)))
        .map(([, target]) => `${file}: ${target}`),
    );
    expect(broken).toEqual([]);
  });
});
