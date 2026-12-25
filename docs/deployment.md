# Deployment

sgpwapi targets [Cloudflare Workers](https://developers.cloudflare.com/workers/), not a generic Node.js HTTP server. The deployed Worker uses the Fetch API and bindings; Node.js filesystem APIs are limited to build scripts.

## Deploy

1. Install dependencies. The post-install script synchronizes plugin configuration.

   ```sh
   npm install
   ```

2. Authenticate the [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/commands/#login):

   ```sh
   npx wrangler login
   ```

3. Review [wrangler.jsonc](../wrangler.jsonc), [sgpwapi.json](../sgpwapi.json), and [sgpwapi.plugins.json](../sgpwapi.plugins.json). Set the Worker name, runtime settings, and enabled plugins for your deployment.
4. Configure any [Worker bindings](https://developers.cloudflare.com/workers/runtime-apis/bindings/) and store credentials as [secrets](https://developers.cloudflare.com/workers/configuration/secrets/).
5. Deploy with Wrangler:

   ```sh
   npm run deploy
   ```

The deployment lifecycle discovers and validates modules/plugins before Wrangler bundles the Worker. To check the bundle without publishing it, run `npx wrangler deploy --dry-run`. See [Architecture](architecture.md) for what discovery generates and [Configuration](configuration.md) for runtime settings.

## Local preview

Run `npm run dev` to start Wrangler's local Worker preview. This runs discovery first and exercises the Worker runtime, unlike starting a standalone Node.js server. See Cloudflare's [local development guide](https://developers.cloudflare.com/workers/development-testing/) for Wrangler preview behavior.
