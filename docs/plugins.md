# API plugins

An API plugin is an npm package whose entry module exports a `modules` array. The package must be a direct `dependencies` or `optionalDependencies` entry so build-time discovery can find it. Plugins are bundled into the Worker; they are not loaded from a filesystem at runtime.

## Package structure

Declare the plugin entry in `package.json`:

```json
{
  "name": "@scope/example-api-plugin",
  "version": "1.0.0",
  "type": "module",
  "exports": "./src/index.js",
  "sgpwapi": {
    "plugin": {
      "version": "1.0.0",
      "entry": "./src/index.js"
    }
  }
}
```

`sgpwapi.plugin.entry` must be a relative `./` path to a `.js` or `.mjs` file inside the package. `version` is optional and falls back to the npm package version.

Export the module definitions from the entry:

```js
export const modules = [
  {
    name: "example-plugin-hello",
    description: "Returns a greeting from the plugin.",
    version: "1.0.0",
    method: "GET",
    path: "/plugin-hello",
    pathArgs: {},
    queryParams: {
      name: {
        requiredTypes: ["String"],
        default: "world",
        description: "Name to greet",
      },
    },
    headers: {},
    async handler({ args, pluginConfig }) {
      return Response.json({
        greeting: `${pluginConfig.greeting ?? "Hello"}, ${args.query.name}!`,
      });
    },
  },
];
```

Plugin module definitions use the same [route metadata and handler context](modules.md#route-and-argument-metadata) as local modules. Module names and route signatures must be unique across the full API. Do not define `pluginConfig` on a module; discovery reserves and injects it.

## Install and configure

Add the package to the host project's production dependencies, then run `npm run sync-plugins`:

```sh
npm install @scope/example-api-plugin
npm run sync-plugins
```

This updates [sgpwapi.plugins.json](../sgpwapi.plugins.json). Its `plugins` object is keyed by installed package name:

```json
{
  "plugins": {
    "@scope/example-api-plugin": {
      "enabled": true,
      "options": {
        "greeting": "Welcome"
      }
    }
  }
}
```

`enabled` must be a boolean and controls whether that package is included; `options` must be an object and is provided to each handler as `pluginConfig`. Newly synchronized plugins default to enabled with empty options. A plugin module can also be disabled through `modules.<module-name>.enabled` in [sgpwapi.json](configuration.md#runtime-configuration).

Plugin synchronization runs after install and can be run manually with `npm run sync-plugins`. Module/plugin discovery runs before development, tests, builds, and deployment. For the available npm scripts, see [Getting started](getting-started.md#common-commands).

## Access and runtime metadata

`plugins.enabled` in [sgpwapi.json](configuration.md#runtime-configuration) controls global discovery and registration. It is separate from `plugins.access`, which gates metadata access only. When `plugins.access` is not `true`, `router.getPlugins()` throws a `SecurityError`; the `/sgpwapi` endpoint uses the same protected API.

Plugin options are embedded in generated Worker code and should not contain secrets. Store credentials as [Cloudflare Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/) and access them through the handler's `env` binding.
