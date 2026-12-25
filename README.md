# sgpwapi

Simple general-purpose Worker Application Programming Interface.

## Quick start

```sh
git clone https://github.com/EnbloxC3/sgpwapi.git
```

or

```sh
git clone https://gitlab.com/EnbloxC3/sgpwapi.git
```

```sh
npm install
npm start
```

- Start test server in your device with `npm start`.
- Run the checks with `npm test`.
- Build the generated registry with `npm run build`.
- Deploy to the [Cloudflare Workers](https://www.cloudflare.com/products/workers/) with `npm run deploy`

## API documentation

- `GET /document` lists the API routes.
- `GET /document/<module-name>` returns a module's metadata.
- `GET /openapi.json` returns the OpenAPI document.

## Developer documentation

Start at the [Developer documentation](docs/index.md) for guides on setup, architecture, configuration, extending the API, plugins, and deployment.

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
