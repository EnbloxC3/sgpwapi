import { jsonResponse } from "@/core/response.js";

const SENSITIVE_HEADERS = new Set([
  "authorization",
  "cookie",
  "set-cookie",
  "proxy-authorization",
  "x-api-key",
  "x-auth-token",
  "cf-access-jwt-assertion",
]);

export default {
  name: "headers",
  description: "Returns request headers with sensitive values redacted.",
  version: "1.0.0",
  method: "GET",
  path: "/headers",
  pathArgs: {},
  queryParams: {},
  headers: {},
  extraDocInfo: {
    redactedHeaders: [...SENSITIVE_HEADERS],
    redactionPattern:
      "Header names containing auth, token, secret, credential, api-key, or session are redacted.",
  },

  async handler({ request }) {
    const headers = Object.fromEntries(
      [...request.headers].map(([name, value]) => [
        name,
        SENSITIVE_HEADERS.has(name.toLowerCase()) ||
        /(?:^|[-_])(?:auth|authorization|token|secret|credential|session|api[-_]?key)(?:$|[-_])/i.test(
          name,
        ) ||
        /^cookie\d*$/i.test(name)
          ? "[REDACTED]"
          : value,
      ]),
    );
    return jsonResponse({ headers });
  },
};
