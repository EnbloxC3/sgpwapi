import { errorResponse, jsonResponse } from "@/core/response.js";

export default {
  name: "url",
  description: "Encodes or decodes a URL component.",
  version: "1.0.0",
  method: "GET",
  path: "/url",
  pathArgs: {},
  queryParams: {
    v: {
      required: true,
      requiredTypes: ["String"],
      description: "Input value",
    },
    a: {
      requiredTypes: ["Enum"],
      values: ["encode", "decode"],
      default: "encode",
      description: "Action",
    },
  },
  headers: {},
  extraDocInfo: {},

  async handler({ args }) {
    const { v, a } = args.query;
    try {
      const value =
        a === "encode" ? encodeURIComponent(v) : decodeURIComponent(v);
      return jsonResponse({ value, action: a });
    } catch (error) {
      if (error instanceof URIError) {
        return errorResponse("Input contains invalid URL encoding", 1, 400);
      }
      throw error;
    }
  },
};
