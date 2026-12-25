import { errorResponse, jsonResponse } from "@/core/response.js";

export default {
  name: "json-format-get",
  description: "Formats JSON provided as a query parameter.",
  version: "1.0.0",
  method: "GET",
  path: "/json/format",
  pathArgs: {},
  queryParams: {
    v: { required: true, requiredTypes: ["String"], description: "JSON input" },
    i: {
      requiredTypes: ["Integer"],
      default: 2,
      description: "Indentation size",
    },
  },
  headers: {},
  extraDocInfo: {},

  async handler({ args }) {
    const { v, i } = args.query;
    if (i < 0 || i > 8)
      return errorResponse("Indentation size must be between 0 and 8", 1, 400);
    try {
      return jsonResponse({ value: JSON.stringify(JSON.parse(v), null, i) });
    } catch (error) {
      if (error instanceof SyntaxError)
        return errorResponse("Input contains invalid JSON", 1, 400);
      throw error;
    }
  },
};
