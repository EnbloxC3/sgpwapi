import { API_PROPERTIES } from "../../core/api-info.js";
import { jsonResponse } from "../../core/response.js";

export default {
  name: "document",
  description: "Lists API routes and module export keys.",
  version: "1.0.0",
  method: "GET",
  path: "/document",
  pathArgs: {},
  queryParams: {},
  headers: {},
  extraDocInfo: {},

  async handler({ router }) {
    return jsonResponse({
      ...API_PROPERTIES,
      routes: router.getRoutes(),
    });
  }
};
