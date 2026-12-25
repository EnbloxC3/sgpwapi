# sgpwapi developer documentation

These guides explain how to develop, configure, understand, and deploy sgpwapi. They document the API platform itself, not individual endpoint behavior.

## Guides

- [Getting started](getting-started.md) - whats sgpwapi, install dependencies, run locally, and use the build/test scripts.
- [Architecture](architecture.md) - understand discovery, the generated registry, and Worker request handling.
- [Configuration](configuration.md) - configure HTTP, CORS, limits, modules, and plugins.
- [Adding modules](modules.md) - create local API modules and access handler context.
- [API plugins](plugins.md) - package, install, configure, and test third-party or local plugins.
- [Deployment](deployment.md) - deploy to your Cloudflare account with Wrangler.

## API reference

Endpoint metadata is maintained by the modules and generated at runtime:

- `GET /document` lists the API routes.
- `GET /document/<module-name>` returns a module's metadata.
- `GET /openapi.json` returns the OpenAPI document.

Do not duplicate endpoint-by-endpoint API reference content in these developer guides.
