import { errorResponse } from "@/core/response.js";

export default {
  name: "http-status",
  description: "Returns a text response with the requested HTTP status.",
  version: "1.0.0",
  method: "GET",
  path: "/http/status",
  pathArgs: {},
  queryParams: {
    c: {
      required: true,
      requiredTypes: ["Integer"],
      description: "HTTP status code",
    },
    m: { requiredTypes: ["String"], description: "Custom response message" },
  },
  headers: {},
  extraDocInfo: { responseContentType: "text/plain; charset=utf-8" },
  successResponses: {
    default: {
      description:
        "Returns a text response using the requested HTTP status code.",
      content: {
        "text/plain": { schema: { type: "string" } },
      },
    },
    200: {
      description: "Returns a text response with status 200.",
      content: {
        "text/plain": { schema: { type: "string" } },
      },
    },
    400: {
      description: "Returns the requested status or a JSON input error.",
      content: {
        "text/plain": { schema: { type: "string" } },
      },
    },
  },

  async handler({ args }) {
    const { c, m } = args.query;
    if (c < 200 || c > 599)
      return errorResponse(
        "code must be an HTTP status from 200 to 599",
        1,
        400,
      );
    const body =
      c === 204 || c === 205 || c === 304 ? null : (m ?? `HTTP ${c}`);
    return new Response(body, {
      status: c,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  },
};
