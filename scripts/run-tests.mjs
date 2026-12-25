import { mkdtemp, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const testRoot = path.join(projectRoot, "test");

async function findTestFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await findTestFiles(entryPath)));
    } else if (entry.isFile() && entry.name.endsWith(".test.js")) {
      files.push(entryPath);
    }
  }

  return files.sort();
}

const testFiles = await findTestFiles(testRoot);
if (testFiles.length === 0) {
  throw new Error(`No test files found in "${testRoot}".`);
}

const outputDirectory = await mkdtemp(
  path.join(projectRoot, ".sgpwapi-tests-"),
);
try {
  await build({
    entryPoints: testFiles,
    outbase: testRoot,
    outdir: outputDirectory,
    bundle: true,
    platform: "node",
    format: "esm",
    packages: "external",
    target: "node22",
    tsconfig: path.join(projectRoot, "tsconfig.json"),
    logLevel: "silent",
  });

  const bundledTests = testFiles.map((file) =>
    path.join(
      outputDirectory,
      `${path.relative(testRoot, file).slice(0, -".js".length)}.js`,
    ),
  );
  const result = spawnSync(process.execPath, ["--test", ...bundledTests], {
    cwd: projectRoot,
    stdio: "inherit",
  });

  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  await rm(outputDirectory, { recursive: true, force: true });
}
