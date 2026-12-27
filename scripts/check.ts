import { spawnSync } from "node:child_process";
import { globSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";

const root = fileURLToPath(new URL("../", import.meta.url));

function runNode(args: string[], timeout: number): void {
  const result = spawnSync(process.execPath, args, {
    cwd: root,
    encoding: "utf8",
    timeout,
    killSignal: "SIGKILL",
  });
  if (result.status === 0) return;

  const output = [result.stdout, result.stderr].filter(Boolean).join("\n").trim();
  const reason = result.error?.message ?? (result.signal
    ? `Stopped by ${result.signal}`
    : `Exited with code ${result.status}`);
  throw new Error(output ? `${reason}\n${output}` : reason);
}

async function lint(): Promise<void> {
  const files = globSync("**/*.{ts,mts,cts}", {
    cwd: root,
    exclude: ["**/node_modules/**", "**/dist/**", "**/.git/**", "logs/**"],
  }).sort();
  const eslint = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: [
      {
        files: ["**/*.{ts,mts,cts}"],
        rules: {
          eqeqeq: ["error", "always", { null: "ignore" }],
          "no-constant-binary-expression": "error",
          "no-debugger": "error",
          "no-dupe-keys": "error",
          "no-fallthrough": "error",
          "no-unreachable": "error",
          "no-unsafe-finally": "error",
          "prefer-const": "error",
        },
      },
      { files: ["**/*.cts"], languageOptions: { sourceType: "commonjs" } },
    ],
  });

  // Strip types without changing source locations so lint points to the original file.
  const results = await Promise.all(files.map(async (file) => {
    const source = await readFile(join(root, file), "utf8");
    try {
      return await eslint.lintText(stripTypeScriptTypes(source), { filePath: file });
    } catch (error) {
      throw new Error(`${file}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }));
  const formatter = await eslint.loadFormatter("stylish");
  const report = (await formatter.format(results.flat())).trim();
  if (report) throw new Error(report);
}

const start = performance.now();
const checks = [
  { name: "types", run: () => runNode(["node_modules/typescript/bin/tsc", "--noEmit", "--pretty", "false"], 20_000) },
  { name: "lint", run: lint },
  { name: "tests", run: () => runNode(["--test", "--test-reporter=spec", "tests/**/*.test.ts"], 240_000) }, // On a calm Mac under 35 s, 143 s while other cards' runs load it (27 Dec, load 48 to 66).
];
const outcomes = [];

for (const { name, run } of checks) {
  try {
    await run();
    outcomes.push(`${name} passed`);
  } catch (error) {
    console.error(`[${name}] ${error instanceof Error ? error.message : String(error)}`);
    outcomes.push(`${name} failed`);
    process.exitCode = 1;
  }
}

const seconds = ((performance.now() - start) / 1000).toFixed(2);
console.log(`Check ${process.exitCode ? "failed" : "passed"} (${seconds}s) · ${outcomes.join(" · ")}`);
