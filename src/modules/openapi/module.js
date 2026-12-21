import { createOpenApiDocument } from "../../core/openapi.js";
import { jsonResponse } from "../../core/response.js";

export default {
  name: "openapi",
  description: "Returns the OpenAPI 3.1 specification generated from API module metadata.",
  version: "1.0.0",
  method: "GET",
  path: "/openapi.json",
  pathArgs: {},
  queryParams: {},
  headers: {},
  extraDocInfo: {},

  async handler({ router }) {
    const routes = router.getRoutes();
    const version = routes.find((route) => route.version)?.version ?? "1.0.0";
    return jsonResponse(createOpenApiDocument(routes, version));
  }
};
