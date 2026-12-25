# Adding modules

Create `src/modules/<name>/module.js` and default-export one module definition. The directory name must match `name`; the build-time [discovery script](../scripts/discover-modules.mjs) finds modules recursively, validates names and routes, and regenerates the registry. Do not edit the generated registry or register endpoints in [src/index.js](../src/index.js).

```js
export default {
  name: "hello",
  description: "Returns a greeting for the requested user.",
  version: "1.0.0",
  method: "GET",
  path: "/hello/:id",
  pathArgs: {
    id: {
      required: true,
      requiredTypes: ["Integer"],
      description: "User identifier",
    },
  },
  queryParams: {
    greeting: {
      requiredTypes: ["String"],
      default: "Hello",
      description: "Greeting text",
    },
  },
  headers: {},

  async handler({ args }) {
    return Response.json({
      message: `${args.query.greeting}, user ${args.path.id}!`,
    });
  },
};
```

Run `npm run build` to discover and validate new modules. For the build pipeline and registry behavior, see [Architecture](architecture.md).

## Route and argument metadata

`method` and `path` define the route. The method must be allowed by [`http.allowedMethods`](configuration.md#runtime-configuration); path parameters use `:name` segments and each must have a matching `pathArgs` entry. Duplicate module names and route signatures fail discovery.

Use `pathArgs` for URL path segments, `queryParams` for query-string values, and `headers` for request headers. A definition can use these properties:

| Property        | Behavior                                                                                                                                                                                                                                                                                                                                             |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `required`      | Rejects a missing path argument, query parameter, or header.                                                                                                                                                                                                                                                                                         |
| `requiredTypes` | Accepted input types: `String`, `Integer`, `Float`, `Bool`, `Object`, `Array`, `Enum`, and `Any`. Multiple types are accepted as alternatives. `Bool` accepts `true`/`false`, `1`/`0`, and a bare query flag as `true`; `Object` expects JSON text; `Array` splits on the API's array separator, default is Unit Separator (x1F url encoded as %1F). |
| `values`        | Restricts path and query inputs to one of the listed values. For headers, this check runs when `requiredTypes` is also set.                                                                                                                                                                                                                          |
| `default`       | Supplies a value when an optional path/query value is absent. Defaults are not applied to headers.                                                                                                                                                                                                                                                   |
| `description`   | Documents the argument for [`/document`](#api-reference) and [`/openapi.json`](#api-reference).                                                                                                                                                                                                                                                      |

Unknown query parameters are rejected. Repeated values for a declared query parameter are also invalid. See [URLSearchParams](https://developer.mozilla.org/en-US/docs/Web/API/URLSearchParams) for query-string encoding.

## Handler context

Handlers receive one context object. Destructure only what the module needs:

| Property            | Value                                                                                                                                       |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `request`           | The incoming Fetch API `Request`.                                                                                                           |
| `url`               | The parsed `URL`, including pathname and query string.                                                                                      |
| `env`               | Cloudflare Worker bindings, including configured secrets.                                                                                   |
| `ctx`               | Cloudflare `ExecutionContext`.                                                                                                              |
| `params`            | Decoded route parameters before type conversion; values are strings.                                                                        |
| `args`              | Validated inputs: `args.path`, `args.query`, and `args.headers`. Defaults are included in the applicable path/query group.                  |
| `requestBodySchema` | `module.requestBody?.schema`, passed as metadata for handlers that read a body. The router does not parse or validate bodies automatically. |
| `options`           | Per-module object from `modules.<name>.options` in [sgpwapi.json](configuration.md#runtime-configuration); defaults to `{}`.                |
| `pluginConfig`      | Per-package plugin options for plugin-provided modules; defaults to `{}` for local modules.                                                 |
| `router`            | Router API described below.                                                                                                                 |

For JSON request bodies, define `requestBody` metadata and explicitly use `readJsonBody(request, requestBodySchema)` from [src/core/request.js](../src/core/request.js). The helper checks JSON content type, size, required fields, and property `type`, `enum`, numeric `minimum`/`maximum`, string `minLength`/`maxLength`, and `default` values. It returns `{ value }` for a valid body or `{ error }` for a failed check. See [JSON Schema](https://json-schema.org/understanding-json-schema/) for the schema vocabulary; sgpwapi implements a subset, not the complete specification.

## Router properties

`router` exposes methods for inspecting the active registry:

| Method         | Result                                                                                                  |
| -------------- | ------------------------------------------------------------------------------------------------------- |
| `getModules()` | Array of active module definitions, including their handlers.                                           |
| `getRoutes()`  | Array of route metadata suitable for documentation.                                                     |
| `getPlugins()` | Plugin package/module metadata; requires `plugins.access: true`, otherwise it throws a `SecurityError`. |

Plugin metadata access is also controlled by [plugin configuration](plugins.md#access-and-runtime-metadata).

## API reference

Endpoint-specific metadata is generated from module definitions. Use `GET /document`, `GET /document/<module-name>`, or `GET /openapi.json`; do not maintain a separate developer-guide page for each endpoint.
