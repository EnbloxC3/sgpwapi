import { rm } from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const entryPoint = path.join(projectRoot, "scripts", "discover-modules.mjs");
const bundleFile = path.join(
  projectRoot,
  "scripts",
  `.sgpwapi-discovery-${process.pid}-${Date.now()}.mjs`,
);

try {
  await build({
    entryPoints: [entryPoint],
    outfile: bundleFile,
    bundle: true,
    platform: "node",
    format: "esm",
    packages: "external",
    target: "node22",
    tsconfig: path.join(projectRoot, "tsconfig.json"),
    logLevel: "silent",
  });

  const result = spawnSync(process.execPath, [bundleFile], {
    cwd: projectRoot,
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  await rm(bundleFile, { force: true });
}
