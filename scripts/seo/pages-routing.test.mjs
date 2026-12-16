import { describe, it, expect } from "vitest";
import { parseRedirects, resolvePagesRequest } from "./pages-routing.mjs";

const files = new Set(["index.html", "uk.html", "us.html", "app.html", "404.html", "72-hour-kit-netherlands-english.html"]);
const exists = (f) => files.has(f);
const rules = parseRedirects(`
# comment
/uk/ /uk 301
/start /app 200
/premium/* /app 200
`);

describe("Cloudflare Pages routing used by vite preview (SEO S1.4)", () => {
  it("serves flat files without a trailing slash", () => {
    expect(resolvePagesRequest("/uk", rules, exists)).toEqual({ file: "uk.html", status: 200 });
    expect(resolvePagesRequest("/", rules, exists)).toEqual({ file: "index.html", status: 200 });
  });
  it("redirects the trailing slash and .html", () => {
    expect(resolvePagesRequest("/uk/", rules, exists)).toEqual({ redirect: "/uk", status: 301 });
    expect(resolvePagesRequest("/uk.html", rules, exists)).toEqual({ redirect: "/uk", status: 308 });
  });
  it("rewrites app routes to the shell", () => {
    expect(resolvePagesRequest("/start", rules, exists)).toEqual({ file: "app.html", status: 200 });
    expect(resolvePagesRequest("/premium/plans", rules, exists)).toEqual({ file: "app.html", status: 200 });
  });
  it("answers anything else with a real 404", () => {
    expect(resolvePagesRequest("/nope", rules, exists)).toEqual({ file: "404.html", status: 404 });
  });
});
