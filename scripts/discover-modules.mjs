import {
  access,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import { createRouter } from "../src/core/router.js";
import { getModuleMetadata } from "../src/core/documentation.js";
import {
  discoverInstalledPlugins,
  readPluginConfig,
  resolvePluginEntry,
  validatePluginModules,
} from "./plugin-config.mjs";
import { CONFIG } from "../src/core/config.js";

const defaultProjectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

async function findModuleFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const discovered = [];

  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      discovered.push(...(await findModuleFiles(entryPath)));
    } else if (entry.isFile() && entry.name === "module.js") {
      discovered.push(entryPath);
    }
  }

  return discovered;
}

export function validateModuleName(moduleFile, moduleDefinition) {
  const directoryName = path.basename(path.dirname(moduleFile));
  if (
    !moduleDefinition ||
    typeof moduleDefinition !== "object" ||
    typeof moduleDefinition.name !== "string" ||
    moduleDefinition.name.length === 0
  ) {
    throw new TypeError(
      `Module in "${directoryName}" must default-export an object with a non-empty name.`,
    );
  }
  if (moduleDefinition.name !== directoryName) {
    throw new Error(
      `Module folder "${directoryName}" must match its exported name "${moduleDefinition.name}".`,
    );
  }
}

export function isModuleEnabled(name, modulesConfig = CONFIG.modules) {
  return (
    modulesConfig?.[name]?.enabled ??
    modulesConfig?.["*"]?.enabled ??
    true
  );
}

async function loadModuleDefinitions(projectRoot, moduleFiles, pluginEntries) {
  const tempDirectory = await mkdtemp(
    path.join(projectRoot, ".sgpwapi-discovery-"),
  );
  const entryFile = path.join(tempDirectory, "entry.js");
  const bundleFile = path.join(tempDirectory, "bundle.mjs");
  const relativeSpecifier = (file) => {
    const relativePath = path
      .relative(tempDirectory, file)
      .split(path.sep)
      .join("/");
    return relativePath.startsWith(".") ? relativePath : `./${relativePath}`;
  };
  const imports = [
    ...moduleFiles.map(
      (file, index) =>
        `import local${index} from ${JSON.stringify(relativeSpecifier(file))};`,
    ),
    ...pluginEntries.map(
      ({ entryFile: file }, index) =>
        `import { modules as plugin${index} } from ${JSON.stringify(relativeSpecifier(file))};`,
    ),
  ];
  const localNames = moduleFiles.map((_, index) => `local${index}`);
  const pluginNames = pluginEntries.map((_, index) => `plugin${index}`);
  const source = [
    ...imports,
    `export const localModules = [${localNames.join(", ")}];`,
    `export const pluginModules = [${pluginNames.join(", ")}];`,
    "",
  ].join("\n");
  const tsconfigFile = path.join(projectRoot, "tsconfig.json");
  let tsconfig;
  try {
    await access(tsconfigFile);
    tsconfig = tsconfigFile;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  try {
    await writeFile(entryFile, source, "utf8");
    await build({
      entryPoints: [entryFile],
      outfile: bundleFile,
      bundle: true,
      platform: "browser",
      format: "esm",
      target: "es2022",
      ...(tsconfig ? { tsconfig } : {}),
      logLevel: "silent",
    });

    return await import(
      `${pathToFileURL(bundleFile).href}?cache=${Date.now()}`
    );
  } finally {
    await rm(tempDirectory, { recursive: true, force: true });
  }
}

function exportTargetsForRoot(exportsField) {
  let rootExport = exportsField;
  if (
    exportsField &&
    typeof exportsField === "object" &&
    !Array.isArray(exportsField)
  ) {
    const subpathKeys = Object.keys(exportsField).filter((key) =>
      key.startsWith("."),
    );
    if (subpathKeys.length > 0) {
      rootExport = exportsField["."];
      if (rootExport === undefined) return [];
    }
  }

  const targets = [];
  function collectTargets(value, condition = "") {
    if (typeof value === "string") {
      if (!condition.startsWith("types")) targets.push(value);
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) collectTargets(item, condition);
      return;
    }
    if (!value || typeof value !== "object") return;
    for (const [key, nestedValue] of Object.entries(value)) {
      if (key.startsWith("types")) continue;
      collectTargets(nestedValue, key);
    }
  }
  collectTargets(rootExport);
  return targets;
}

function packageExportsPluginEntry(plugin) {
  const expectedEntry = path.posix.normalize(
    plugin.pluginEntry.replaceAll("\\", "/"),
  );
  const targets = exportTargetsForRoot(plugin.packageManifest.exports);
  return (
    targets.length > 0 &&
    targets.every(
      (target) =>
        typeof target === "string" &&
        path.posix.normalize(target.replaceAll("\\", "/")) === expectedEntry,
    )
  );
}

export function createRegistrySource(
  moduleFiles,
  pluginImports,
  generatedDirectory,
) {
  const localImports = moduleFiles.map((file, index) => {
    const modulePath = path
      .relative(generatedDirectory, file)
      .split(path.sep)
      .join("/");
    const specifier = modulePath.startsWith(".")
      ? modulePath
      : `./${modulePath}`;
    return `import module${index} from ${JSON.stringify(specifier)};`;
  });
  const localNames = moduleFiles.map((_, index) => `module${index}`);
  const usedPluginIds = new Set();
  const plugins = pluginImports.map((plugin) => {
    const pluginId = createHash("sha256")
      .update(plugin.packageName)
      .digest("hex")
      .slice(0, 16);
    if (usedPluginIds.has(pluginId)) {
      throw new Error(
        `Plugin identifier hash collision for package "${plugin.packageName}".`,
      );
    }
    usedPluginIds.add(pluginId);
    return { ...plugin, pluginId };
  });
  const imports = plugins.map((plugin) => {
    const { entryFile, packageName, pluginId } = plugin;
    if (packageExportsPluginEntry(plugin)) {
      return `import { modules as plugin_${pluginId}Modules } from ${JSON.stringify(packageName)};`;
    }
    const modulePath = path
      .relative(generatedDirectory, entryFile)
      .split(path.sep)
      .join("/");
    const specifier = modulePath.startsWith(".")
      ? modulePath
      : `./${modulePath}`;
    return `import { modules as plugin_${pluginId}Modules } from ${JSON.stringify(specifier)};`;
  });
  const pluginDefinitions = plugins.flatMap(
    ({ pluginId, options, moduleCount, moduleIndexes }) => {
      const indexes =
        moduleIndexes ??
        Array.from({ length: moduleCount }, (_, index) => index);
      return indexes.map((sourceIndex, index) => {
        const moduleIndex = index + 1;
        return `const plugin_${pluginId}_${moduleIndex} = { ...plugin_${pluginId}Modules[${sourceIndex}], pluginConfig: ${JSON.stringify(options)} };`;
      });
    },
  );
  const pluginNames = plugins.flatMap(
    ({ pluginId, moduleCount, moduleIndexes }) => {
      const indexes =
        moduleIndexes ??
        Array.from({ length: moduleCount }, (_, index) => index);
      return Array.from(
        { length: indexes.length },
        (_, index) => `plugin_${pluginId}_${index + 1}`,
      );
    },
  );
  const pluginRegistry = Object.fromEntries(
    plugins.map(
      ({
        packageName,
        packageManifest,
        pluginEntry,
        moduleDefinitions = [],
      }) => [
        packageName,
        {
          plugin: {
            version:
              packageManifest.sgpwapi?.plugin?.version ??
              packageManifest.version,
            entry: pluginEntry,
          },
          modules: Object.fromEntries(
            moduleDefinitions.map((module) => [
              module.name,
              getModuleMetadata(module),
            ]),
          ),
        },
      ],
    ),
  );

  return [
    "// Generated by scripts/discover-modules.mjs. Do not edit.",
    ...localImports,
    ...imports,
    "",
    ...pluginDefinitions,
    `const modules = [${[...localNames, ...pluginNames].join(", ")}];`,
    `const plugins = ${JSON.stringify(pluginRegistry)};`,
    "",
    "export { modules, plugins };",
    "export default modules;",
    "",
  ].join("\n");
}

export async function discoverModules(
  projectRoot = defaultProjectRoot,
  config = CONFIG,
) {
  const modulesRoot = path.join(projectRoot, "src", "modules");
  const generatedDirectory = path.join(projectRoot, "src", "generated");
  const generatedFile = path.join(generatedDirectory, "modules.js");
  const moduleFiles = (await findModuleFiles(modulesRoot)).sort();
  const pluginConfig = config.plugins?.enabled === false
    ? { plugins: {} }
    : await readPluginConfig(projectRoot);
  const installedPlugins = config.plugins?.enabled === false
    ? new Map()
    : await discoverInstalledPlugins(projectRoot);
  const configuredPluginEntries = [];
  for (const [packageName, settings] of Object.entries(
    pluginConfig.plugins,
  ).sort(([first], [second]) => first.localeCompare(second))) {
    if (settings.enabled === false) continue;
    const installedPlugin = installedPlugins.get(packageName);
    if (!installedPlugin) {
      throw new Error(
        `Configured API plugin "${packageName}" is not an installed direct dependency with valid sgpwapi plugin metadata.`,
      );
    }

    const packageManifest = JSON.parse(
      await readFile(
        path.join(installedPlugin.packageRoot, "package.json"),
        "utf8",
      ),
    );
    configuredPluginEntries.push({
      packageName,
      entryFile: resolvePluginEntry(
        installedPlugin.packageRoot,
        packageManifest.sgpwapi.plugin,
      ),
      packageManifest,
      settings,
    });
  }

  const {
    localModules: discoveredLocalModules,
    pluginModules: discoveredPluginModules,
  } = await loadModuleDefinitions(
    projectRoot,
    moduleFiles,
    configuredPluginEntries,
  );
  const enabledModuleFiles = [];
  const localModules = [];
  for (const [index, file] of moduleFiles.entries()) {
    const moduleDefinition = discoveredLocalModules[index];
    validateModuleName(file, moduleDefinition);

    if (isModuleEnabled(moduleDefinition.name, config.modules)) {
      enabledModuleFiles.push(file);
      localModules.push(moduleDefinition);
    } else {
      console.log(
        `Module "${moduleDefinition.name}" is disabled in configuration and will not be included.`,
      );
    }
  }

  const pluginImports = [];
  const pluginModules = [];
  for (const [pluginIndex, plugin] of configuredPluginEntries.entries()) {
    const { packageName, entryFile, packageManifest, settings } = plugin;
    const exportedModules = discoveredPluginModules[pluginIndex];
    validatePluginModules(packageName, exportedModules);

    const options = settings.options ?? {};
    const moduleIndexes = [];
    for (const [index, module] of exportedModules.entries()) {
      if (isModuleEnabled(module.name, config.modules)) {
        moduleIndexes.push(index);
      } else {
        console.log(
          `Module "${module.name}" is disabled in configuration and will not be included.`,
        );
      }
    }
    pluginImports.push({
      packageName,
      entryFile,
      pluginEntry: packageManifest.sgpwapi.plugin.entry,
      packageManifest,
      options,
      moduleCount: moduleIndexes.length,
      moduleIndexes,
      moduleDefinitions: moduleIndexes.map((index) => exportedModules[index]),
    });
    pluginModules.push(
      ...moduleIndexes.map((index) => ({
        ...exportedModules[index],
        pluginConfig: options,
      })),
    );
  }

  createRouter([...localModules, ...pluginModules]);
  const output = createRegistrySource(
    enabledModuleFiles,
    pluginImports,
    generatedDirectory,
  );

  await mkdir(generatedDirectory, { recursive: true });
  await writeFile(generatedFile, output, "utf8");
  console.log(
    `Discovered and validated ${localModules.length} local module(s) and ${pluginImports.length} API plugin(s).`,
  );
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  await discoverModules(defaultProjectRoot);
}
