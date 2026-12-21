import { jsonResponse } from "../../core/response.js";

export default {
  name: "text-length",
  description: "Returns Unicode code point, UTF-8 byte, and UTF-16 lengths.",
  version: "1.0.0",
  method: "GET",
  path: "/text/length",
  pathArgs: {},
  queryParams: {
    v: { required: true, requiredTypes: ["String"], description: "Input text" }
  },
  headers: {},
  extraDocInfo: { responseFields: ["characters", "bytes", "utf16Length"] },

  async handler({ args }) {
    const value = args.query.v;
    return jsonResponse({
      characters: [...value].length,
      bytes: new TextEncoder().encode(value).length,
      utf16Length: value.length
    });
  }
};
