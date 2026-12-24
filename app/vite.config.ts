// Builds the web app into dist/. The Worker serves it from its own origin; the GitHub Pages build
// sets PAGES_BASE and VITE_API_URL to call the Worker from another origin.
import { rmSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const pages = process.env.PAGES_BASE;

export default defineConfig({
  root: "web",
  base: pages || "/",
  publicDir: "../public",
  build: { outDir: "../dist", emptyOutDir: true },
  plugins: [
    react(),
    {
      // GitHub Pages cannot send headers, so the policy goes into the document.
      name: "pages-policy",
      transformIndexHtml: (html) =>
        pages
          ? html.replace(
              "<head>",
              `<head>\n    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'self' ${process.env.VITE_API_URL}; base-uri 'none'">\n    <meta name="referrer" content="no-referrer">`,
            )
          : html,
      // The diagnostic, access-code and streaming pages only work on the Worker's origin.
      closeBundle() {
        if (!pages) return;
        for (const file of ["_headers", "style.css", "code.js", "log.js", "diag", "learners", "stream"]) {
          const names = file.includes(".") || file === "_headers" ? [file] : [`${file}.html`, `${file}.js`];
          for (const name of names) rmSync(new URL(`./dist/${name}`, import.meta.url), { force: true });
        }
      },
    },
  ],
});
