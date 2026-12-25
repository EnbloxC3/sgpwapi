import { errorResponse, jsonResponse } from "@/core/response.js";
import { randomFromAlphabet } from "@/core/random.js";

const ALPHABETS = {
  alphanumeric:
    "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ",
  alphabetic: "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ",
  numeric: "0123456789",
  hex: "0123456789abcdef",
};

export default {
  name: "random-string",
  description: "Generates a cryptographically random string.",
  version: "1.0.0",
  method: "GET",
  path: "/random/string",
  pathArgs: {},
  queryParams: {
    l: {
      requiredTypes: ["Integer"],
      default: 16,
      description: "Output length",
    },
    c: {
      requiredTypes: ["Enum"],
      values: Object.keys(ALPHABETS),
      default: "alphanumeric",
      description: "Character set",
    },
    x: { requiredTypes: ["String"], description: "Custom character set" },
  },
  headers: {},
  extraDocInfo: {},

  async handler({ args }) {
    const { l, c, x } = args.query;
    if (l < 1 || l > 512)
      return errorResponse("length must be between 1 and 512", 1, 400);
    const alphabet = x ?? ALPHABETS[c];
    if ([...alphabet].length < 2 || [...alphabet].length > 256) {
      return errorResponse(
        "The selected character set must contain 2-256 characters",
        1,
        400,
      );
    }
    return jsonResponse({
      value: randomFromAlphabet(l, [...new Set(alphabet)].join("")),
    });
  },
};
