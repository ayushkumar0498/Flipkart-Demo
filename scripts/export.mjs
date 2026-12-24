// Export only the project files needed to run a new, local demonstration.
// Never include environment files, preview storage, the hosted ID or .git.
import { mkdirSync, cpSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
process.chdir(resolve(dirname(fileURLToPath(import.meta.url)), ".."));
mkdirSync(".sites-runtime", { recursive: true });
const base = mkdtempSync(resolve(".sites-runtime", "package-"));
const dest = join(base, "SwiftKart");
for (const file of [
  "app",
  "worker",
  "drizzle",
  "tests",
  "public/p",
  "public/sale.webp",
  "public/favicon.svg",
  "tsconfig.json",
  "postcss.config.mjs",
  "README.md",
  ".gitignore",
]) {
  cpSync(file, join(dest, file), { recursive: true });
}
rmSync(join(dest, "app/api/source"), { recursive: true, force: true });
const json = (n) => JSON.parse(readFileSync(n, "utf8"));
const write = (n, data) => writeFileSync(join(dest, n), JSON.stringify(data, null, 2) + "\n");
const pkg = json("package.json");
const lock = json("package-lock.json");
pkg.name = lock.name = lock.packages[""].name = "swiftkart-college";
pkg.scripts = {
  setup:
    "wrangler d1 migrations apply DB --local --config local.jsonc --persist-to .wrangler/state",
  dev: "vite --host 127.0.0.1 --port 5173 --strictPort",
  test: "node --test tests/store.test.mjs",
  typecheck: "tsc --noEmit",
  build: "vinext build",
};
pkg.devDependencies.rolldown = lock.packages["node_modules/rolldown"].version;
lock.packages[""].devDependencies = pkg.devDependencies;
write("package.json", pkg);
write("package-lock.json", lock);
const db = {
  binding: "DB",
  database_name: "local",
  database_id: "00000000-0000-4000-8000-000000000000",
  migrations_dir: "drizzle",
};
write("local.jsonc", {
  name: "swiftkart-college",
  compatibility_date: "2026-05-15",
  d1_databases: [db],
});
writeFileSync(
  join(dest, "vite.config.ts"),
  `import vinext from 'vinext'
import { defineConfig } from 'vite'
import { cloudflare } from '@cloudflare/vite-plugin'

export default defineConfig({
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    fs: {deny: ['.env', '.env.*', '**/.dev.vars*', '**/.wrangler/**', '**/.git/**']},
  },
  plugins: [
    vinext(),
    cloudflare({
      viteEnvironment: { name: 'rsc', childEnvironments: ['ssr'] },
      inspectorPort: false,
      config: {
        main: './worker/index.ts',
        compatibility_flags: ['nodejs_compat'],
        d1_databases: [${JSON.stringify(db)}],
      },
    }),
  ],
})
`,
);
const archive = join(base, "SwiftKart.zip");
execFileSync("zip", ["-qr", archive, "SwiftKart"], { cwd: base });
mkdirSync("private", { recursive: true });
writeFileSync(
  "private/download.ts",
  "export const bundle = " + JSON.stringify(readFileSync(archive).toString("base64")) + ";\n",
);
cpSync(archive, ".sites-runtime/SwiftKart.zip");
rmSync(base, { recursive: true, force: true });
