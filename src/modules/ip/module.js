import { jsonResponse } from "../../core/response.js";

export default {
  name: "ip",
  description: "Returns the client IP address supplied by Cloudflare.",
  version: "1.0.0",
  method: "GET",
  path: "/ip",
  pathArgs: {},
  queryParams: {},
  headers: {},
  extraDocInfo: { sourceHeader: "CF-Connecting-IP" },

  async handler({ request }) {
    return jsonResponse({ ip: request.headers.get("CF-Connecting-IP") });
  }
};
