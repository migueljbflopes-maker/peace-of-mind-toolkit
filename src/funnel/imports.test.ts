/**
 * CLAUDE.md, conversion sprint privacy rule: funnel code must not reach the
 * Supabase client, except the module that writes leads, waitlist and survey
 * answers (src/funnel/leads.ts).
 *
 * Starting from every file in src/funnel, this follows every static import,
 * re-export and dynamic import(" ") of local code, and fails when:
 *  - a chain reaches src/integrations/supabase/client.ts;
 *  - a visited file imports the Supabase package or reads a Supabase URL or
 *    key from the environment (a client built by hand);
 *  - a visited file uses an import the walk cannot follow: require(),
 *    import.meta.glob, or import() of anything but a plain quoted string;
 *  - a local import cannot be resolved to a file.
 * Packages other than @supabase/* are not followed.
 */
import { describe, it, expect } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const SRC = resolve(__dirname, "..");
const FUNNEL = resolve(__dirname);
const CLIENT = join(SRC, "integrations/supabase/client.ts");
/** The only funnel modules allowed to reach the server. */
const ALLOWED = new Set([join(FUNNEL, "leads.ts")]);
const CODE = /\.(ts|tsx|js|jsx|mts|mjs|cts|cjs)$/;
const EXTENSIONS = ["", ".ts", ".tsx", ".js", ".jsx", ".mts", ".mjs", "/index.ts", "/index.tsx", "/index.js"];

function filesIn(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return filesIn(path);
    return CODE.test(name) && !/\.test\.[a-z]+$/.test(name) ? [path] : [];
  });
}

export interface Scan {
  specifiers: string[];
  /** Reasons this source cannot be checked, or reaches Supabase by hand. */
  problems: string[];
}

/** What a source file imports, and anything the walk cannot follow. */
export function scanSource(source: string): Scan {
  const specifiers = [
    ...source.matchAll(/(?:^|[\s;}])(?:import|export)\s[^'"`;]*?\sfrom\s*["']([^"']+)["']/g),
    ...source.matchAll(/(?:^|[\s;{}()])import\s*["']([^"']+)["']/g),
    ...source.matchAll(/\bimport\s*\(\s*["']([^"']+)["']\s*\)/g),
  ].map((m) => m[1]);
  const problems: string[] = [];
  if (/\brequire\s*\(/.test(source)) problems.push("require()");
  if (/import\.meta\.glob/.test(source)) problems.push("import.meta.glob");
  const dynamic = source.match(/\bimport\s*\(/g)?.length ?? 0;
  const plain = source.match(/\bimport\s*\(\s*["'][^"']+["']\s*\)/g)?.length ?? 0;
  if (dynamic > plain) problems.push("import() of something other than a plain string");
  if (specifiers.some((s) => s.startsWith("@supabase/"))) problems.push("imports @supabase/*");
  if (/VITE_SUPABASE_|SUPABASE_URL|SUPABASE_(ANON|PUBLISHABLE)_KEY/.test(source)) problems.push("reads a Supabase URL or key");
  return { specifiers, problems };
}

function resolveLocal(from: string, spec: string): string | null {
  const bare = spec.split("?")[0].replace(/\.(js|jsx|mjs)$/, "");
  const base = bare.startsWith("@/") ? join(SRC, bare.slice(2)) : resolve(dirname(from), bare);
  for (const ext of EXTENSIONS) {
    const candidate = base + ext;
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

const isLocal = (spec: string) => spec.startsWith("@/") || spec.startsWith(".");

/** Problems found walking the imports from `start`, each with its chain. */
function walk(start: string): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  const queue: string[][] = [[start]];
  const show = (chain: string[]) => chain.map((f) => relative(SRC, f)).join(" → ");
  while (queue.length) {
    const chain = queue.shift()!;
    const file = chain[chain.length - 1];
    if (file === CLIENT) {
      found.push(`reaches the Supabase client: ${show(chain)}`);
      continue;
    }
    if (seen.has(file) || (ALLOWED.has(file) && chain.length > 1)) continue;
    seen.add(file);
    if (!CODE.test(file)) continue; // css, json, images
    const { specifiers, problems } = scanSource(readFileSync(file, "utf8"));
    for (const problem of problems) found.push(`${problem}: ${show(chain)}`);
    for (const spec of specifiers.filter(isLocal)) {
      if (/\.(css|json|svg|png|jpe?g|webp)(\?.*)?$/.test(spec)) continue;
      const target = resolveLocal(file, spec);
      if (target) queue.push([...chain, target]);
      else found.push(`cannot resolve "${spec}": ${show(chain)}`);
    }
  }
  return found;
}

describe("funnel imports (no Supabase outside leads.ts)", () => {
  const files = filesIn(FUNNEL).filter((f) => !ALLOWED.has(f));

  it("finds the funnel files", () => {
    expect(files.map((f) => relative(FUNNEL, f))).toEqual(
      expect.arrayContaining(["pages/FolderPage.tsx", "pages/StartPage.tsx", "pages/ResultPage.tsx", "folder.ts"]),
    );
  });

  it.each(files.map((f) => [relative(SRC, f), f]))("%s does not reach Supabase", (_, file) => {
    expect(walk(file)).toEqual([]);
  });

  it("would catch leads.ts if it were not the allowed module", () => {
    expect(walk(join(FUNNEL, "leads.ts")).some((p) => p.startsWith("reaches the Supabase client"))).toBe(true);
  });
});

describe("the import scanner", () => {
  const specs = (source: string) => scanSource(source).specifiers;
  const problems = (source: string) => scanSource(source).problems;

  it("reads every static form", () => {
    expect(specs(`import a from "./a";\nimport { b,\n c } from '@/b';\nexport * from "./c";\nexport { d } from "./d";\nimport "./e";\nfoo(); import "./f";\nimport type { G } from "./g";`)).toEqual(
      expect.arrayContaining(["./a", "@/b", "./c", "./d", "./e", "./f", "./g"]),
    );
  });

  it("reads a plain dynamic import", () => {
    expect(specs(`const m = await import("./lazy");`)).toEqual(["./lazy"]);
    expect(problems(`const m = await import("./lazy");`)).toEqual([]);
  });

  it.each([
    ["template-string import()", "import(`@/integrations/supabase/client`)"],
    ["import() with a comment", 'import(/* x */ "@/integrations/supabase/client")'],
    ["import() of a variable", "import(path)"],
    ["require()", 'const c = require("@/integrations/supabase/client")'],
    ["import x = require()", 'import c = require("./client")'],
    ["import.meta.glob", 'import.meta.glob("@/integrations/supabase/*.ts")'],
    ["the Supabase package", 'import { createClient } from "@supabase/supabase-js"'],
    ["a Supabase URL from the environment", "fetch(import.meta.env.VITE_SUPABASE_URL)"],
  ])("rejects %s", (_, source) => {
    expect(problems(source)).not.toEqual([]);
  });

  it("resolves .js suffixes and ?query imports, and reports what it cannot resolve", () => {
    const from = join(FUNNEL, "x.ts");
    expect(resolveLocal(from, "@/integrations/supabase/client.js")).toBe(CLIENT);
    expect(resolveLocal(from, "@/integrations/supabase/client?raw")).toBe(CLIENT);
    expect(resolveLocal(from, "./does-not-exist")).toBeNull();
  });
});
