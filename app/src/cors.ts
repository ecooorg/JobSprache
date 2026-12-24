// The GitHub Pages copy of the web app calls this Worker from another origin. Only that exact origin is
// allowed, and only for the routes the app uses. Authentication is unchanged: a header, no cookies.
export const PAGES_ORIGIN = "https://ecooorg.github.io";

const ROUTES = new Set(
  ["health", "scenarios", "turn", "analyze", "translate", "lesson", "review", "progress", "forget", "dictionary", "me", "learners", "log"].map(
    (name) => `/api/${name}`,
  ),
);

export const crossOrigin = (request: Request, url: URL) =>
  request.headers.get("origin") === PAGES_ORIGIN && ROUTES.has(url.pathname);

export const sameOrAllowed = (origin: string | null, url: URL) =>
  !origin || origin === url.origin || (origin === PAGES_ORIGIN && ROUTES.has(url.pathname));

export function preflight(): Response {
  return new Response(null, {
    status: 204,
    headers: {
      "access-control-allow-origin": PAGES_ORIGIN,
      "access-control-allow-methods": "GET, POST",
      "access-control-allow-headers": "content-type, x-passphrase",
      "access-control-max-age": "86400",
      vary: "origin",
    },
  });
}

export function withCors(response: Response): Response {
  const copy = new Response(response.body, response);
  copy.headers.set("access-control-allow-origin", PAGES_ORIGIN);
  copy.headers.set("vary", "origin");
  return copy;
}
