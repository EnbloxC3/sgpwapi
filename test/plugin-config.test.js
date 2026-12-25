import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  access,
  mkdtemp,
  mkdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import {
  PLUGIN_CONFIG_FILENAME,
  resolvePluginEntry,
  syncPluginConfig,
  validatePluginModules,
} from "../scripts/plugin-config.mjs";
import {
  createRegistrySource,
  discoverModules,
  isModuleEnabled,
} from "../scripts/discover-modules.mjs";

test("syncs marked direct dependencies while preserving plugin settings", async () => {
  const projectRoot = await mkdtemp(
    path.join(os.tmpdir(), "sgpwapi-plugin-test-"),
  );
  try {
    await writeFile(
      path.join(projectRoot, "package.json"),
      JSON.stringify({
        type: "module",
        dependencies: {
          "@test/api-plugin": "1.0.0",
          "ordinary-package": "1.0.0",
        },
        devDependencies: {
          "dev-api-plugin": "1.0.0",
        },
      }),
    );

    const pluginRoot = path.join(
      projectRoot,
      "node_modules",
      "@test",
      "api-plugin",
    );
    await mkdir(path.join(pluginRoot, "dist"), { recursive: true });
    await writeFile(
      path.join(pluginRoot, "package.json"),
      JSON.stringify({
        name: "@test/api-plugin",
        sgpwapi: { plugin: { entry: "./dist/index.js" } },
      }),
    );
    await writeFile(
      path.join(pluginRoot, "dist", "index.js"),
      "export const modules = [];\n",
    );

    const ordinaryRoot = path.join(
      projectRoot,
      "node_modules",
      "ordinary-package",
    );
    await mkdir(ordinaryRoot, { recursive: true });
    await writeFile(
      path.join(ordinaryRoot, "package.json"),
      JSON.stringify({ name: "ordinary-package" }),
    );

    await writeFile(
      path.join(projectRoot, PLUGIN_CONFIG_FILENAME),
      JSON.stringify({
        plugins: {
          "@test/api-plugin": { enabled: false, options: { mode: "custom" } },
          "removed-plugin": { enabled: true, options: {} },
        },
      }),
    );

    const originalConsoleLog = console.log;
    console.log = () => {};
    try {
      await syncPluginConfig(projectRoot);
    } finally {
      console.log = originalConsoleLog;
    }
    const config = JSON.parse(
      await readFile(path.join(projectRoot, PLUGIN_CONFIG_FILENAME), "utf8"),
    );
    assert.deepEqual(config.plugins, {
      "@test/api-plugin": { enabled: false, options: { mode: "custom" } },
    });
  } finally {
    await rm(projectRoot, { recursive: true, force: true });
  }
});

test("validates plugin entry paths and module exports", async () => {
  const projectRoot = await mkdtemp(
    path.join(os.tmpdir(), "sgpwapi-plugin-path-"),
  );
  const packageRoot = path.join(projectRoot, "plugins", "sample");
  try {
    await mkdir(packageRoot, { recursive: true });
    assert.throws(
      () => resolvePluginEntry(packageRoot, { entry: "./../../outside.js" }),
      /inside its package directory/,
    );
    assert.throws(
      () => resolvePluginEntry(packageRoot, { entry: "./dist/index.json" }),
      /JavaScript ES module/,
    );
  } finally {
    await rm(projectRoot, { recursive: true, force: true });
  }
  assert.throws(
    () => validatePluginModules("@test/plugin", {}),
    /must export a "modules" array/,
  );
  assert.throws(
    () =>
      validatePluginModules("@test/plugin", [
        { name: "test", pluginConfig: {} },
      ]),
    /reserved "pluginConfig" field/,
  );
  assert.doesNotThrow(() =>
    validatePluginModules("@test/plugin", [{ name: "test" }]),
  );
});

test("generates static plugin imports and passes configured plugin options", () => {
  const projectRoot = path.resolve(os.tmpdir(), "sgpwapi-plugin-registry");
  const source = createRegistrySource(
    [],
    [
      {
        packageName: "test-plugin",
        entryFile: path.join(
          projectRoot,
          "node_modules",
          "test-plugin",
          "dist",
          "index.js",
        ),
        pluginEntry: "./dist/index.js",
        packageManifest: {
          version: "1.0.0",
          exports: { ".": "./dist/index.js" },
        },
        options: { greeting: "hello" },
        moduleCount: 2,
        moduleIndexes: [1],
        moduleDefinitions: [{
          name: "exposed",
          description: "An exposed endpoint.",
          version: "1.0.0",
          method: "GET",
          path: "/exposed",
          handler() {},
        }],
      },
      {
        packageName: "legacy-plugin",
        entryFile: path.join(
          projectRoot,
          "node_modules",
          "legacy-plugin",
          "dist",
          "index.js",
        ),
        pluginEntry: "./dist/index.js",
        packageManifest: {
          version: "2.0.0",
          exports: { ".": "./dist/other.js" },
        },
        options: {},
        moduleCount: 0,
      },
    ],
    path.join(projectRoot, "src", "generated"),
  );

  const pluginId = createHash("sha256").update("test-plugin").digest("hex").slice(0, 16);
  const legacyPluginId = createHash("sha256").update("legacy-plugin").digest("hex").slice(0, 16);
  assert.ok(source.includes(
    `import { modules as plugin_${pluginId}Modules } from "test-plugin";`,
  ));
  assert.ok(source.includes(
    `import { modules as plugin_${legacyPluginId}Modules } from "../../node_modules/legacy-plugin/dist/index.js";`,
  ));
  assert.ok(source.includes(
    `const plugin_${pluginId}_1 = { ...plugin_${pluginId}Modules[1], pluginConfig: {"greeting":"hello"} };`,
  ));
  assert.ok(source.includes(`const modules = [plugin_${pluginId}_1];`));
  assert.ok(source.includes(
    `"test-plugin":{"plugin":{"version":"1.0.0","entry":"./dist/index.js"},"modules":{"exposed":{"name":"exposed"`,
  ));
  assert.ok(source.includes("export { modules, plugins };"));
});

test("module enablement honors per-module and wildcard configuration", () => {
  const modulesConfig = {
    "*": { enabled: true },
    disabled: { enabled: false },
    override: { enabled: true },
  };

  assert.equal(isModuleEnabled("enabled", modulesConfig), true);
  assert.equal(isModuleEnabled("disabled", modulesConfig), false);
  assert.equal(
    isModuleEnabled("disabled", {
      ...modulesConfig,
      "*": { enabled: false },
      disabled: { enabled: true },
    }),
    true,
  );
  assert.equal(
    isModuleEnabled("enabled", { ...modulesConfig, "*": { enabled: false } }),
    false,
  );
});

test("discovers and bundles an installed plugin endpoint with its config", async () => {
  const projectRoot = await mkdtemp(
    path.join(os.tmpdir(), "sgpwapi-plugin-build-"),
  );
  try {
    await mkdir(path.join(projectRoot, "src", "modules", "local"), {
      recursive: true,
    });
    await writeFile(
      path.join(projectRoot, "src", "modules", "local", "module.js"),
      `export default {
        name: "local",
        method: "GET",
        path: "/local",
        pathArgs: {},
        queryParams: {},
        handler() { return new Response("local"); }
      };\n`,
    );
    await mkdir(path.join(projectRoot, "src", "modules", "disabled"), {
      recursive: true,
    });
    await writeFile(
      path.join(projectRoot, "src", "modules", "disabled", "module.js"),
      `export default {
        name: "disabled",
        method: "GET",
        path: "/local",
        pathArgs: {},
        queryParams: {},
        handler() { return new Response("disabled"); }
      };\n`,
    );
    await mkdir(path.join(projectRoot, "node_modules", "test-plugin", "dist"), {
      recursive: true,
    });
    await writeFile(
      path.join(projectRoot, "package.json"),
      JSON.stringify({
        type: "module",
        dependencies: { "test-plugin": "1.0.0" },
      }),
    );
    await writeFile(
      path.join(projectRoot, "node_modules", "test-plugin", "package.json"),
      JSON.stringify({
        name: "test-plugin",
        version: "0.0.0",
        type: "module",
        exports: { ".": "./dist/index.js" },
        sgpwapi: { plugin: { entry: "./dist/index.js" } },
      }),
    );
    await writeFile(
      path.join(projectRoot, "node_modules", "test-plugin", "dist", "index.js"),
      `export const modules = [{
        name: "plugin-endpoint",
        method: "GET",
        path: "/plugin-endpoint",
        pathArgs: {},
        queryParams: {},
        handler() { return new Response("plugin"); }
      }, {
        name: "disabled",
        method: "GET",
        path: "/local",
        pathArgs: {},
        queryParams: {},
        handler() { return new Response("disabled plugin module"); }
      }];\n`,
    );
    await writeFile(
      path.join(projectRoot, PLUGIN_CONFIG_FILENAME),
      JSON.stringify({
        plugins: {
          "test-plugin": { enabled: true, options: { greeting: "hello" } },
        },
      }),
    );

    await discoverModules(projectRoot, {
      modules: {
        "*": { enabled: true },
        disabled: { enabled: false },
      },
    });
    const registryFile = path.join(
      projectRoot,
      "src",
      "generated",
      "modules.js",
    );
    const registry = await import(
      `${pathToFileURL(registryFile).href}?test=${Date.now()}`
    );

    assert.deepEqual(
      registry.default.map(({ name }) => name),
      ["local", "plugin-endpoint"],
    );

    assert.deepEqual(registry.default[1].pluginConfig, { greeting: "hello" });
    assert.deepEqual(registry.plugins["test-plugin"].plugin, {
      version: "0.0.0",
      entry: "./dist/index.js",
    });
    assert.deepEqual(
      Object.keys(registry.plugins["test-plugin"].modules),
      ["plugin-endpoint"],
    );
    assert.equal(
      registry.plugins["test-plugin"].modules["plugin-endpoint"].path,
      "/plugin-endpoint",
    );

    await discoverModules(projectRoot, {
      modules: { "*": { enabled: true }, disabled: { enabled: false } },
      plugins: { enabled: false },
    });
    const disabledPluginRegistry = await import(
      `${pathToFileURL(registryFile).href}?plugins-disabled=${Date.now()}`
    );
    assert.deepEqual(
      disabledPluginRegistry.default.map(({ name }) => name),
      ["local"],
    );
    assert.deepEqual(disabledPluginRegistry.plugins, {});
    await access(registryFile);
  } finally {
    await rm(projectRoot, { recursive: true, force: true });
  }
});

test("rejects plugin routes that conflict with local routes during discovery", async () => {
  const projectRoot = await mkdtemp(
    path.join(os.tmpdir(), "sgpwapi-plugin-conflict-"),
  );
  try {
    await mkdir(path.join(projectRoot, "src", "modules", "local"), {
      recursive: true,
    });
    await writeFile(
      path.join(projectRoot, "src", "modules", "local", "module.js"),
      `export default {
        name: "local",
        method: "GET",
        path: "/same",
        pathArgs: {},
        queryParams: {},
        handler() { return new Response("local"); }
      };\n`,
    );
    await mkdir(path.join(projectRoot, "node_modules", "test-plugin", "dist"), {
      recursive: true,
    });
    await writeFile(
      path.join(projectRoot, "package.json"),
      JSON.stringify({
        type: "module",
        dependencies: { "test-plugin": "1.0.0" },
      }),
    );
    await writeFile(
      path.join(projectRoot, "node_modules", "test-plugin", "package.json"),
      JSON.stringify({
        name: "test-plugin",
        type: "module",
        sgpwapi: { plugin: { entry: "./dist/index.js" } },
      }),
    );
    await writeFile(
      path.join(projectRoot, "node_modules", "test-plugin", "dist", "index.js"),
      `export const modules = [{
        name: "plugin-endpoint",
        method: "GET",
        path: "/same",
        pathArgs: {},
        queryParams: {},
        handler() { return new Response("plugin"); }
      }];\n`,
    );
    await writeFile(
      path.join(projectRoot, PLUGIN_CONFIG_FILENAME),
      JSON.stringify({
        plugins: { "test-plugin": { enabled: true, options: {} } },
      }),
    );

    await assert.rejects(
      discoverModules(projectRoot, {
        modules: { "*": { enabled: true } },
        plugins: { enabled: true },
      }),
      /Duplicate API route/,
    );
  } finally {
    await rm(projectRoot, { recursive: true, force: true });
  }
});
