# v1.2.0

_(minor)_ New modules, new configuration, development docs. Development time: ~1 days 1 hours

## Added

- "module-list" module (`GET /module-list`)
- "sgpwapi" module (`GET /sgpwapi`)
- `modules` field to config, [check](docs/configuration.md#runtime-configuration)
- `plugins` field to config, [check](docs/configuration.md#runtime-configuration)

## Improved

- Using esbuild aliases

---

# v1.1.0

_(minor)_ Development time: ~8 hours

## Added

- Runtime configuration
- "info" module (`GET /info`)

## Improved

- Validation/error logic

## Changed

- Module key `extraDocInfo.requestBody` changed as a root key itself and can validate, internal modules changed too

---

# v1.0.0

Initial release of sgpwapi.
