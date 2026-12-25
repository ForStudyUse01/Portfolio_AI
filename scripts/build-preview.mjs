/**
 * Builds the static preview for GitHub Pages into .preview/out.
 *
 * GitHub Pages serves files only, so this works on a copy of the app with every
 * page that needs a server removed: sign in, dashboard, API routes, public
 * portfolios and the development playground.
 */
import { appendFileSync, cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const work = join(root, ".preview");
const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/$/, "");

const SERVER_ONLY = ["middleware.ts", "app/api", "app/files", "app/auth", "app/(auth)", "app/dashboard", "app/u", "app/preview", "app/dev", "app/setup"];

rmSync(work, { recursive: true, force: true });
for (const item of ["src", "public", "package.json", "tsconfig.json", "postcss.config.mjs"]) {
  cpSync(join(root, item), join(work, item), { recursive: true });
}
for (const item of SERVER_ONLY) rmSync(join(work, "src", item), { recursive: true, force: true });

// .preview is git-ignored, and Tailwind skips ignored files unless they are named.
appendFileSync(join(work, "src/app/globals.css"), '\n@source "..";\n');

writeFileSync(
  join(work, "next.config.mjs"),
  `export default {
  output: "export",
  basePath: ${JSON.stringify(basePath)},
  trailingSlash: true,
  turbopack: { root: ${JSON.stringify(root)} },
  // The full app is type checked by CI; this copy is deliberately missing files.
  typescript: { ignoreBuildErrors: true },
};
`,
);

const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
const build = spawnSync(process.execPath, [next, "build"], {
  cwd: work,
  stdio: "inherit",
  env: { ...process.env, NEXT_PUBLIC_STATIC_PREVIEW: "1", NEXT_PUBLIC_BASE_PATH: basePath },
});
if (build.status !== 0) process.exit(build.status ?? 1);

const out = join(work, "out");
writeFileSync(join(out, ".nojekyll"), "");

// A preview must not offer buttons that lead nowhere.
const pages = readdirSync(out, { recursive: true }).filter((f) => String(f).endsWith(".html"));
const dead = pages.filter((f) => /href="[^"]*\/(login|signup|dashboard)\/?["?#]/.test(readFileSync(join(out, String(f)), "utf8")));
if (!existsSync(join(out, "index.html")) || !existsSync(join(out, "templates/index.html")) || dead.length) {
  console.error("Preview is incomplete or links to account pages:", dead);
  process.exit(1);
}
console.log(`Static preview ready: ${pages.length} pages in .preview/out`);
