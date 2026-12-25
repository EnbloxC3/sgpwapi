import { errorResponse, jsonResponse } from "@/core/response.js";
import { randomFromAlphabet } from "@/core/random.js";

const DEFAULT_ALPHABET =
  "_-0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

export default {
  name: "nanoid",
  description: "Generates a cryptographically random Nano ID.",
  version: "1.0.0",
  method: "GET",
  path: "/nanoid",
  pathArgs: {},
  queryParams: {
    s: {
      requiredTypes: ["Integer"],
      default: 21,
      description: "Generated ID length",
    },
    a: { requiredTypes: ["String"], description: "Custom character alphabet" },
  },
  headers: {},
  extraDocInfo: {},

  async handler({ args }) {
    const { s, a = DEFAULT_ALPHABET } = args.query;
    const alphabet = [...a];
    if (
      s < 1 ||
      s > 256 ||
      alphabet.length < 2 ||
      alphabet.length > 256 ||
      new Set(alphabet).size !== alphabet.length
    ) {
      return errorResponse(
        "size must be 1-256 and alphabet must contain 2-256 unique characters",
        1,
        400,
      );
    }
    return jsonResponse({ id: randomFromAlphabet(s, a) });
  },
};
