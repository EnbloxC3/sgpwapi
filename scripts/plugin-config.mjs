import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export const PLUGIN_CONFIG_FILENAME = "sgpwapi.plugins.json";

export function resolvePluginEntry(packageRoot, pluginMetadata) {
  const entry = pluginMetadata?.entry;
  if (typeof entry !== "string" || !entry.startsWith("./")) {
    throw new TypeError(
      "Plugin metadata must provide a relative ./ entry path.",
    );
  }

  const resolvedRoot = path.resolve(packageRoot);
  const resolvedEntry = path.resolve(resolvedRoot, entry);
  if (!resolvedEntry.startsWith(`${resolvedRoot}${path.sep}`)) {
    throw new TypeError(
      "Plugin entry must resolve inside its package directory.",
    );
  }
  if (![".js", ".mjs"].includes(path.extname(resolvedEntry))) {
    throw new TypeError(
      "Plugin entry must be a JavaScript ES module (.js or .mjs).",
    );
  }
  return resolvedEntry;
}

export function validatePluginModules(packageName, exportedModules) {
  if (!Array.isArray(exportedModules)) {
    throw new TypeError(
      `Plugin "${packageName}" must export a "modules" array.`,
    );
  }
  for (const [index, module] of exportedModules.entries()) {
    if (!module || typeof module !== "object" || Array.isArray(module)) {
      throw new TypeError(
        `Plugin "${packageName}" module at index ${index} must be an object.`,
      );
    }
    if (Object.hasOwn(module, "pluginConfig")) {
      throw new TypeError(
        `Plugin "${packageName}" modules must not define the reserved "pluginConfig" field.`,
      );
    }
  }
}

async function readJson(filePath) {
  return JSON.parse(await readFile(filePath, "utf8"));
}

export async function discoverInstalledPlugins(projectRoot) {
  const projectManifest = await readJson(
    path.join(projectRoot, "package.json"),
  );
  const dependencies = {
    ...projectManifest.optionalDependencies,
    ...projectManifest.dependencies,
  };
  const plugins = new Map();

  for (const packageName of Object.keys(dependencies).sort()) {
    const packageRoot = path.join(
      projectRoot,
      "node_modules",
      ...packageName.split("/"),
    );
    let packageManifest;
    try {
      packageManifest = await readJson(path.join(packageRoot, "package.json"));
    } catch (error) {
      if (error.code === "ENOENT") continue;
      throw error;
    }

    const pluginMetadata = packageManifest.sgpwapi?.plugin;
    if (!pluginMetadata) continue;

    const entryFile = resolvePluginEntry(packageRoot, pluginMetadata);
    await access(entryFile);
    plugins.set(packageName, { packageRoot, entryFile });
  }
  return plugins;
}

function validatePluginSettings(packageName, settings) {
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
    throw new TypeError(
      `Configuration for plugin "${packageName}" must be an object.`,
    );
  }
  if (settings.enabled !== undefined && typeof settings.enabled !== "boolean") {
    throw new TypeError(
      `Configuration option "enabled" for plugin "${packageName}" must be a boolean.`,
    );
  }
  if (
    settings.options !== undefined &&
    (!settings.options ||
      typeof settings.options !== "object" ||
      Array.isArray(settings.options))
  ) {
    throw new TypeError(
      `Configuration option "options" for plugin "${packageName}" must be an object.`,
    );
  }
}

export async function readPluginConfig(projectRoot) {
  const configPath = path.join(projectRoot, PLUGIN_CONFIG_FILENAME);
  let config;
  try {
    config = await readJson(configPath);
  } catch (error) {
    if (error.code === "ENOENT") {
      throw new Error(
        `Missing ${PLUGIN_CONFIG_FILENAME}; run "npm run sync-plugins" first.`,
      );
    }
    throw error;
  }
  if (
    !config ||
    typeof config !== "object" ||
    Array.isArray(config) ||
    !config.plugins ||
    typeof config.plugins !== "object" ||
    Array.isArray(config.plugins)
  ) {
    throw new TypeError(
      `${PLUGIN_CONFIG_FILENAME} must contain a "plugins" object.`,
    );
  }
  for (const [packageName, settings] of Object.entries(config.plugins)) {
    validatePluginSettings(packageName, settings);
  }
  return config;
}

export async function syncPluginConfig(projectRoot) {
  const configPath = path.join(projectRoot, PLUGIN_CONFIG_FILENAME);
  let config = { plugins: {} };
  try {
    config = await readJson(configPath);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  if (
    !config ||
    typeof config !== "object" ||
    Array.isArray(config) ||
    (config.plugins !== undefined &&
      (!config.plugins ||
        typeof config.plugins !== "object" ||
        Array.isArray(config.plugins)))
  ) {
    throw new TypeError(
      `${PLUGIN_CONFIG_FILENAME} must contain a "plugins" object.`,
    );
  }
  config.plugins ??= {};
  for (const [packageName, settings] of Object.entries(config.plugins)) {
    validatePluginSettings(packageName, settings);
  }

  const discoveredPlugins = await discoverInstalledPlugins(projectRoot);
  const configuredPlugins = {};
  for (const [packageName, plugin] of discoveredPlugins) {
    configuredPlugins[packageName] = config.plugins[packageName] ?? {
      enabled: true,
      options: {},
    };
  }

  const output = `${JSON.stringify({ ...config, plugins: configuredPlugins }, null, 2)}\n`;
  await mkdir(projectRoot, { recursive: true });
  await writeFile(configPath, output, "utf8");
  console.log(
    `Synchronized ${discoveredPlugins.size} API plugin(s) in ${PLUGIN_CONFIG_FILENAME}.`,
  );
}
