import { errorResponse, jsonResponse } from "@/core/response.js";

export default {
  name: "text-slug",
  description: "Converts text into a URL-friendly slug.",
  version: "1.0.0",
  method: "GET",
  path: "/text/slug",
  pathArgs: {},
  queryParams: {
    v: { required: true, requiredTypes: ["String"], description: "Input text" },
    s: {
      requiredTypes: ["String"],
      default: "-",
      description: "Word separator",
    },
    l: {
      requiredTypes: ["Bool"],
      default: true,
      description: "Convert to lowercase",
    },
  },
  headers: {},
  extraDocInfo: {},

  async handler({ args }) {
    const { v, s, l } = args.query;
    if (s.length > 8 || /[\r\n]/.test(s))
      return errorResponse(
        "Separator must be at most 8 characters and contain no line breaks",
        1,
        400,
      );
    let value = v.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
    if (l) value = value.toLowerCase();
    value = value
      .replace(/[^\p{L}\p{N}]+/gu, s)
      .replace(
        new RegExp(
          `^${s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}|${s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
          "g",
        ),
        "",
      );
    return jsonResponse({ value });
  },
};
