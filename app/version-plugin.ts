// Lets Vite and Vitest import the root VERSION file as text, as Wrangler does (see wrangler.toml).
export const versionText = {
  name: "version-text",
  transform(code: string, id: string) {
    return id.endsWith("/VERSION") ? `export default ${JSON.stringify(code)};` : null;
  },
};
