import { ERROR_TYPES } from "../../core/api-info.js";
import { jsonResponse } from "../../core/response.js";

export default {
  name: "errortypes",
  description: "Lists API error types or describes one error type.",
  version: "1.0.0",
  method: "GET",
  path: "/errortypes",
  pathArgs: {},
  queryParams: {},
  headers: {},
  extraDocInfo: {},

  async handler() {
    return jsonResponse({ errorTypes: ERROR_TYPES });
  }
};
