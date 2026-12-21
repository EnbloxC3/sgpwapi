import { PARAMETER_TYPES } from "../../core/api-info.js";
import { jsonResponse } from "../../core/response.js";

export default {
  name: "types",
  description: "Lists supported endpoint metadata parameter types.",
  version: "1.0.0",
  method: "GET",
  path: "/types",
  pathArgs: {},
  queryParams: {},
  headers: {},
  extraDocInfo: {},

  async handler() {
    return jsonResponse({ types: PARAMETER_TYPES });
  }
};
