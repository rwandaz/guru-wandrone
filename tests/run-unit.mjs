import { mkdirSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const esbuild = require(path.join(process.cwd(), "node_modules/esbuild"));
const exceljsEntry = require.resolve("exceljs", { paths: [process.cwd()] });

const testStubPlugin = {
  name: "test-stub-plugin",
  setup(build) {
    // Stub Vite ?url / ?raw / ?inline asset imports
    build.onResolve({ filter: /\?(url|raw|inline)$/ }, (args) => ({
      path: args.path,
      namespace: "vite-asset-stub",
    }));
    build.onLoad({ filter: /.*/, namespace: "vite-asset-stub" }, () => ({
      contents: "export default '';",
      loader: "js",
    }));

    // Stub browser-only PDF/canvas/sqlite packages not invoked in Node unit tests
    build.onResolve(
      { filter: /^(jspdf|html2canvas|html-to-image|sql\.js)$/ },
      (args) => ({
        path: args.path,
        namespace: "browser-pkg-stub",
      })
    );
    build.onLoad({ filter: /.*/, namespace: "browser-pkg-stub" }, () => ({
      contents: `
        const noop = () => null;
        export const jsPDF = noop;
        export const toPng = noop;
        export default noop;
      `,
      loader: "js",
    }));

    // Bridge CJS exceljs cleanly into Node ESM from any temp location
    build.onResolve({ filter: /^exceljs$/ }, () => ({
      path: "exceljs",
      namespace: "exceljs-cjs-bridge",
    }));
    build.onLoad({ filter: /.*/, namespace: "exceljs-cjs-bridge" }, () => ({
      contents: `
        import { createRequire } from "node:module";
        const req = createRequire(${JSON.stringify(path.join(process.cwd(), "package.json"))});
        const mod = req(${JSON.stringify(exceljsEntry)});
        export default mod;
      `,
      loader: "js",
    }));
  },
};

const tmpDir = "/home/rwanda/.gemini/antigravity/scratch/teamwork_tmp/0df42094-073f-4c00-b6d0-ac849e1ae88f/unit-build";
mkdirSync(tmpDir, { recursive: true });

try {
  const unitOut = path.join(tmpDir, "portal-fase1.unit.mjs");
  const missingOut = path.join(tmpDir, "portal-fase1.missing-schema.unit.mjs");

  const commonOpts = {
    bundle: true,
    platform: "node",
    format: "esm",
    plugins: [testStubPlugin],
  };

  await esbuild.build({
    ...commonOpts,
    entryPoints: ["tests/portal-fase1.unit.ts"],
    outfile: unitOut,
    define: {
      "import.meta.env": JSON.stringify({
        BASE_URL: "/",
        VITE_SUPABASE_URL: "",
        VITE_SUPABASE_ANON_KEY: "",
      }),
    },
  });

  await esbuild.build({
    ...commonOpts,
    entryPoints: ["tests/portal-fase1.missing-schema.unit.ts"],
    outfile: missingOut,
    define: {
      "import.meta.env": JSON.stringify({
        BASE_URL: "/",
        VITE_SUPABASE_URL: "https://mockproject.supabase.co",
        VITE_SUPABASE_ANON_KEY: "mock-anon-key",
      }),
    },
  });

  execFileSync(
    process.execPath,
    ["--test", "tests/portal-fase1.invariants.mjs", unitOut, missingOut],
    { stdio: "inherit" }
  );
} finally {
  rmSync(tmpDir, { recursive: true, force: true });
}
