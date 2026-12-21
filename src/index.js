import modules from "./generated/modules.js";
import { createRouter } from "./core/router.js";

const router = createRouter(modules);

export default {
  fetch(request, env, ctx) {
    return router.handle(request, env, ctx);
  }
};
