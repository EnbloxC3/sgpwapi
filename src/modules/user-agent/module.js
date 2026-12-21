import { jsonResponse } from "../../core/response.js";

export default {
  name: "user-agent",
  description: "Returns the request User-Agent header.",
  version: "1.0.0",
  method: "GET",
  path: "/user-agent",
  pathArgs: {},
  queryParams: {},
  headers: {},
  extraDocInfo: {},

  async handler({ request }) {
    return jsonResponse({ userAgent: request.headers.get("User-Agent") ?? "" });
  }
};
