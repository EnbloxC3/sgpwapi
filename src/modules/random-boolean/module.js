import { errorResponse, jsonResponse } from "@/core/response.js";
import { randomInt } from "@/core/random.js";

export default {
  name: "random-boolean",
  description: "Generates one or more cryptographically random boolean values.",
  version: "1.0.0",
  method: "GET",
  path: "/random/boolean",
  pathArgs: {},
  queryParams: {
    n: {
      requiredTypes: ["Integer"],
      default: 1,
      description: "Number of values",
    },
  },
  headers: {},
  extraDocInfo: {},

  async handler({ args }) {
    const { n } = args.query;
    if (n < 1 || n > 100)
      return errorResponse("count must be between 1 and 100", 1, 400);
    return jsonResponse({
      values: Array.from({ length: n }, () => Boolean(randomInt(0, 1))),
    });
  },
};
