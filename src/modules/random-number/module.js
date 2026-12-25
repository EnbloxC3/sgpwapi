import { errorResponse, jsonResponse } from "@/core/response.js";
import { randomFloat, randomInt } from "@/core/random.js";

export default {
  name: "random-number",
  description: "Generates a random number in the requested range.",
  version: "1.0.0",
  method: "GET",
  path: "/random/number",
  pathArgs: {},
  queryParams: {
    min: {
      requiredTypes: ["Integer", "Float"],
      default: 0,
      description: "Minimum value",
    },
    max: {
      requiredTypes: ["Integer", "Float"],
      default: 100,
      description: "Maximum value",
    },
    int: {
      requiredTypes: ["Bool"],
      default: true,
      description: "Generate an integer",
    },
  },
  headers: {},
  extraDocInfo: {},

  async handler({ args }) {
    const { min, max, int } = args.query;
    if (
      Math.abs(min) > Number.MAX_SAFE_INTEGER ||
      Math.abs(max) > Number.MAX_SAFE_INTEGER ||
      min > max
    ) {
      return errorResponse(
        "min and max must be within the safe numeric range and min must not exceed max",
        1,
        400,
      );
    }
    if (!int) return jsonResponse({ value: randomFloat(min, max) });
    const lower = Math.ceil(min);
    const upper = Math.floor(max);
    if (lower > upper || upper - lower + 1 > 0x1_0000_0000) {
      return errorResponse(
        "The requested integer range is invalid or too large",
        1,
        400,
      );
    }
    return jsonResponse({ value: randomInt(lower, upper) });
  },
};
