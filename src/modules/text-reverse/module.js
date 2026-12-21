import { jsonResponse } from "../../core/response.js";

export default {
  name: "text-reverse",
  description: "Reverses text by Unicode code point.",
  version: "1.0.0",
  method: "GET",
  path: "/text/reverse",
  pathArgs: {},
  queryParams: {
    v: { required: true, requiredTypes: ["String"], description: "Input text" }
  },
  headers: {},
  extraDocInfo: {},

  async handler({ args }) {
    return jsonResponse({ value: [...args.query.v].reverse().join("") });
  }
};
