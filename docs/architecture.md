# Architecture

sgpwapi separates build-time discovery from Worker request handling. The Worker does not scan the filesystem at runtime.

## Build time

1. `scripts/run-discovery.mjs` invokes the discovery script through esbuild, using the aliases in `tsconfig.json`.
2. `scripts/discover-modules.mjs` recursively finds `src/modules/**/module.js` and checks module names and routes.
3. Installed direct dependencies with sgpwapi plugin metadata are inspected when `plugins.enabled` is true.
4. Module enablement is applied from `sgpwapi.json`; plugin-level settings are read from `sgpwapi.plugins.json`.
5. Discovery writes `src/generated/modules.js`. Local module imports remain relative; plugin imports use their package entry when possible.

Discovery validates duplicate module names, duplicate routes, and module/plugin definitions before producing the registry.

## Worker runtime

`src/index.js` imports the generated module and plugin registries, creates the router, and exports the Worker's `fetch` handler. The router matches method and pathname, validates declared request arguments, invokes the handler, and applies CORS behavior.

Handlers receive the request context, parsed arguments, configured module `options`, plugin `pluginConfig` where applicable, and the router API.

## Aliases and tests

`tsconfig.json` defines source aliases such as `@/core/...` and `$/...`. Wrangler/esbuild resolves aliases for the Worker bundle. The discovery and test scripts also use esbuild so Node's native ESM resolver does not need to understand those aliases.

The generated registry is intentionally not authored by hand. Add or change source modules, then run `npm run build` or a workflow that invokes discovery.

## API metadata

Module metadata drives both `/document` and `/openapi.json`. These runtime endpoints are the source of endpoint-specific documentation; the developer guides describe the platform rather than repeating every endpoint.
