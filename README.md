# sgpwapi

Simple general-purpose Worker Application Programming Interface.

## Development

```sh
npm install
npm run dev
```

Run the tests with `npm test`. Build the generated module registry with `npm run build`.

---

## Runtime configuration

Edit `sgpwapi.json` in the project root to configure HTTP methods, CORS, routing, and request limits. The Worker loads and validates this file when it starts.

---

## Add an endpoint

Create `src/modules/<name>/module.js` and default-export a module definition. The folder name must match the module's `name`. Discovery runs automatically before development, tests, builds, and deployment.

---

## Add a plugin

Install an API plugin as a direct production dependency. Its package must declare an ES module entry point in `package.json`:

```json
{
  "sgpwapi": {
    "plugin": {
      "entry": "./dist/index.js"
    }
  }
}
```

The entry point exports `modules`, an array of API module definitions. After installation, `postinstall` detects packages with this metadata and adds them to `sgpwapi.plugins.json`. The config can enable or disable plugins and set their options:

```json
{
  "plugins": {
    "@scope/my-api-plugin": {
      "enabled": true,
      "options": {}
    }
  }
}
```

Run `npm run sync-plugins` to refresh the config manually. It preserves settings for installed plugins and removes entries for packages that are no longer installed as direct dependencies.

Plugins are statically bundled at build time; they are not loaded from the filesystem at Worker runtime. Their handlers receive `pluginConfig` alongside `request`, `env`, `args`, and the other handler context fields. Plugin options are embedded in the generated bundle, so keep secrets in Cloudflare Worker bindings/secrets and read them from `env`.

When a plugin package's root `exports` target matches its declared plugin entry, the generated registry imports it by npm package name. Otherwise, discovery uses the resolved entry file path directly.

---

## API documentation

- `GET /document` lists the API routes.
- `GET /document/<module-name>` returns a module's metadata.
- `GET /openapi.json` returns the OpenAPI document.

---

## Deploy

Log in with Wrangler using `npx wrangler login`, then run `npm run deploy`.

---

## [Changelog](CHANGELOG.md)

^

---

## License

[MIT](LICENSE)

---

<!-- Repo Info -->

![GitHub code size in bytes](https://img.shields.io/github/languages/code-size/EnbloxC3/sgpwapi)
![GitHub repo size](https://img.shields.io/github/repo-size/EnbloxC3/sgpwapi)
![GitHub repo file or directory count](https://img.shields.io/github/directory-file-count/EnbloxC3/sgpwapi)

<!-- same origin push test >
