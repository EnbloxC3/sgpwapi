# Configuration

sgpwapi reads runtime settings from [sgpwapi.json](../sgpwapi.json). The supported properties and their validation are implemented in [src/core/config.js](../src/core/config.js). Plugin package settings are stored separately in [sgpwapi.plugins.json](../sgpwapi.plugins.json).

## Runtime configuration

The following is a complete example of the runtime configuration shape:

```json
{
  "http": {
    "allowedMethods": ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"]
  },
  "cors": {
    "allowedOrigins": ["*"],
    "allowedHeaders": ["Content-Type"],
    "maxAgeSeconds": 86400
  },
  "router": {
    "preflight": true,
    "trailingSlash": "strict"
  },
  "limits": {
    "requestBodyBytes": 1048576,
    "queryValueLength": 16384,
    "imageUploadBytes": 5242880
  },
  "modules": {
    "*": {
      "enabled": true
    },
    "example": {
      "enabled": true,
      "options": {
        "mode": "compact"
      }
    }
  },
  "plugins": {
    "enabled": true,
    "access": false
  }
}
```

| Property                  | Purpose and validation                                                                                                                                                                                  |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `http.allowedMethods`     | Non-empty, unique array of uppercase method names. It controls which methods can register routes and appears in CORS responses. Include `OPTIONS` when `router.preflight` is `true`.                    |
| `cors.allowedOrigins`     | Non-empty array of `*` or exact HTTP(S) origins such as `https://example.com`. `*` must be the only entry; specific origins cannot include a path.                                                      |
| `cors.allowedHeaders`     | Non-empty array of valid HTTP header names returned in `Access-Control-Allow-Headers`.                                                                                                                  |
| `cors.maxAgeSeconds`      | Non-negative safe integer sent in the `Access-Control-Max-Age` response header.                                                                                                                         |
| `router.preflight`        | Boolean. When `true`, `OPTIONS` requests are handled automatically with a `204` response; `allowedMethods` must include `OPTIONS`. When `false`, `OPTIONS` can be routed like other methods if allowed. |
| `router.trailingSlash`    | Either `strict` (paths must match exactly) or `ignore` (trailing slashes are removed except for `/`).                                                                                                   |
| `limits.requestBodyBytes` | Positive safe integer maximum body size used by the shared request-reading helpers.                                                                                                                     |
| `limits.queryValueLength` | Positive safe integer maximum length for validated path and query values.                                                                                                                               |
| `limits.imageUploadBytes` | Positive safe integer maximum size used by image-upload modules.                                                                                                                                        |
| `modules["*"].enabled`    | (Build-time configuration) Optional boolean default for all local and plugin modules. If omitted, modules default to enabled.                                                                           |
| `modules.<name>.enabled`  | (Build-time configuration) Optional per-module boolean; overrides the wildcard setting. A disabled module is excluded during discovery.                                                                 |
| `modules.<name>.options`  | Optional object passed to the named module handler as `options`. See [module handler context](modules.md#handler-context).                                                                              |
| `plugins.enabled`         | (Build-time configuration) Optional boolean; `false` skips plugin discovery and registration. Otherwise plugin discovery is enabled.                                                                    |
| `plugins.access`          | Optional boolean; only `true` allows `router.getPlugins()` and the `/sgpwapi` endpoint to return plugin metadata. Otherwise access is denied with a `SecurityError`.                                    |

`http`, `cors`, `router`, and `limits` are required objects. Configuration values are checked during load/discovery; invalid types, origins, method lists, or limits stop initialization instead of being silently ignored.

## Plugin package configuration

[sgpwapi.plugins.json](../sgpwapi.plugins.json) maps installed plugin package names to settings:

```json
{
  "plugins": {
    "@scope/example-api-plugin": {
      "enabled": true,
      "options": {
        "greeting": "Hello"
      }
    }
  }
}
```

Each package entry must be an object. `enabled`, when present, must be a boolean; `options`, when present, must be an object. `options` is passed to the plugin's handlers as `pluginConfig`. Run `npm run sync-plugins` after adding or removing plugin dependencies to refresh this file. See [API plugins](plugins.md) for package setup and the difference between global and per-plugin settings.

Keep secrets out of both JSON files: configuration and plugin options are bundled with the Worker. Store secrets as [Cloudflare Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/) and read them from the handler's `env` binding.
