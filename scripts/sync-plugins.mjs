import path from "node:path";
import { fileURLToPath } from "node:url";
import { syncPluginConfig } from "./plugin-config.mjs";

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
await syncPluginConfig(projectRoot);
