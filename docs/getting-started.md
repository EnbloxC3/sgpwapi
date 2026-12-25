# Getting started

## What is sgpwapi

sgpwapi stands for (S)imple (g)eneral (p)urpose (A)(P)(I) ([(A)pplication (P)rogramming (I)nterface](https://en.wikipedia.org/wiki/API))<br>
Which is basically and [Open Source](https://en.wikipedia.org/wiki/Open_source) API for general use, can extended with customization and [plugins](plugins.md)

## Requirements

- Node.js and npm (esbuild)
- A [Cloudflare account](https://dash.cloudflare.com/) for deployment

## Install and run

From the project root:

```sh
npm install
npm start
```

Wrangler starts a local Worker preview. The default local URL is `http://127.0.0.1:8787`.

## Common commands

| Command                | Purpose                                                                                                         |
| ---------------------- | --------------------------------------------------------------------------------------------------------------- |
| `npm start`            | `npm run dev`                                                                                                   |
| `npm run dev`          | Discover modules and start Wrangler's local Worker                                                              |
| `npm test`             | Discover modules, bundle tests with esbuild, and run them                                                       |
| `npm run build`        | Regenerate and validate the module registry                                                                     |
| `npm run sync-plugins` | Refresh plugin entries from installed direct dependencies                                                       |
| `npm run deploy`       | Discover modules and deploy to [Cloudflare Workers](https://www.cloudflare.com/products/workers/) with Wrangler |

Discovery runs before tests, development, and deployment. The generated registry is build output; do not edit it manually.

For the request pipeline and generated files, see [Architecture](architecture.md). For adding functionality, see [Adding modules](modules.md) or [API plugins](plugins.md).
