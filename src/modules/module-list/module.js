import { jsonResponse } from "@/core/response.js";

export default {
  name: "module-list",
  description: "Lists all available modules in array.",
  version: "1.0.0",
  method: "GET",
  path: "/module-list",
  pathArgs: {},
  queryParams: {
    mN: {
      requiredTypes: ["Bool"],
      description:
        "If true, returns the module names instead of just their paths.",
    },
  },
  headers: {},
  extraDocInfo: {},

  async handler({ router, args }) {
    const { mN } = args.query;
    const routes = router
      .getRoutes()
      .map(({ path, name }) => (mN ? name : path));
    return jsonResponse(routes);
  },
};
