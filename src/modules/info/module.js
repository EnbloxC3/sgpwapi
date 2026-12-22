import { API_PROPERTIES } from "../../core/api-info.js";
import { jsonResponse } from "../../core/response.js";

export default {
  name: "info",
  description: "Provides information about the API.",
  version: "1.0.0",
  method: "GET",
  path: "/info",
  pathArgs: {},
  queryParams: {},
  headers: {},
  extraDocInfo: {},

  async handler({ router }) {
    return jsonResponse({
      ...API_PROPERTIES,
    });
  },
};
