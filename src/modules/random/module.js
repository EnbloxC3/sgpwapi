import { errorResponse, jsonResponse } from "@/core/response.js";
import { randomFloat, randomInt } from "@/core/random.js";

export default {
  name: "random",
  description: "Generates a random number in the requested range.",
  version: "1.0.0",
  method: "GET",
  path: "/random",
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

    if (!int) {
      return jsonResponse({ value: randomFloat(min, max) });
    }

    const integerMin = Math.ceil(min);
    const integerMax = Math.floor(max);
    if (
      integerMin > integerMax ||
      integerMax - integerMin + 1 > 0x1_0000_0000
    ) {
      return errorResponse(
        "The requested integer range is invalid or too large",
        1,
        400,
      );
    }
    return jsonResponse({ value: randomInt(integerMin, integerMax) });
  },
};
