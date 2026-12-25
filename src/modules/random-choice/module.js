import { errorResponse, jsonResponse } from "@/core/response.js";
import { randomIndex } from "@/core/random.js";

export default {
  name: "random-choice",
  description: "Selects random items from a Unit Separator-delimited array.",
  version: "1.0.0",
  method: "GET",
  path: "/random/choice",
  pathArgs: {},
  queryParams: {
    i: {
      required: true,
      requiredTypes: ["Array"],
      description:
        "Items separated by ASCII Unit Separator (0x1F; URL-encoded as %1F)",
    },
    n: {
      requiredTypes: ["Integer"],
      default: 1,
      description: "Number of selections",
    },
    u: {
      requiredTypes: ["Bool"],
      default: true,
      description: "Prevent duplicate selections",
    },
  },
  headers: {},
  extraDocInfo: {},

  async handler({ args }) {
    const { i: items, n, u } = args.query;
    if (items.length > 500 || items.some((item) => item.length === 0)) {
      return errorResponse(
        "items must contain 1-500 non-empty values separated by %1F",
        1,
        400,
      );
    }
    if (n < 1 || n > 100)
      return errorResponse("count must be between 1 and 100", 1, 400);
    if (u && n > new Set(items).size)
      return errorResponse("count exceeds the number of unique items", 1, 400);

    const pool = u ? [...new Set(items)] : [...items];
    const values = [];
    for (let index = 0; index < n; index += 1) {
      const selectedIndex = randomIndex(pool.length);
      values.push(pool[selectedIndex]);
      if (u) pool.splice(selectedIndex, 1);
    }
    return jsonResponse({ values });
  },
};
