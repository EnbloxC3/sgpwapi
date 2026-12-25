import { errorResponse } from "@/core/response.js";

export default {
  name: "disabled",
  description: "A module that is disabled.",
  version: "1.0.0",
  method: "GET",
  path: "/disabled",
  pathArgs: {},
  queryParams: {},
  headers: {},
  extraDocInfo: {},

  async handler({ args }) {
    return errorResponse("This module is disabled.", 1, 403);
  },
};
