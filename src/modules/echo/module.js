import { jsonResponse } from "../../core/response.js";

export default {
  name: "echo",
  description: "Returns the provided text.",
  version: "1.0.0",
  method: "GET",
  path: "/echo",
  pathArgs: {},
  queryParams: {
    a: {
      requiredTypes: ["String"],
      default: "",
      description: "Text to return",
    },
    b: {
      requiredTypes: ["Bool"],
      default: false,
      description: "Advanced/full request echo (in JSON)",
    },
  },
  headers: {},
  extraDocInfo: {
    responseContentTypes: [
      "text/plain; charset=utf-8",
      "application/json; charset=utf-8",
    ],
  },

  async handler({ args, request }) {
    if (args.query.b) {
      return jsonResponse({
        method: request.method,
        url: request.url,
        headers: Object.fromEntries(request.headers),
        cf: request.cf ?? null,
      });
    }

    return new Response(args.query.a, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
      },
    });
  },
};
