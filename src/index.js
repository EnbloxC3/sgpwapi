import { modules, plugins } from "./generated/modules.js";
import { createRouter } from "./core/router.js";

const router = createRouter(modules, plugins);

export default {
  fetch(request, env, ctx) {
    return router.handle(request, env, ctx);
  }
};
