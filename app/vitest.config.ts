import { defineConfig } from "vitest/config";
import { versionText } from "./version-plugin.ts";

export default defineConfig({ plugins: [versionText], test: { include: ["test/**/*.test.ts"], root: "." } });
