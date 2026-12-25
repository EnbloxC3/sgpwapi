import { errorResponse, jsonResponse } from "@/core/response.js";
import { POSSIBLE_ERRORS } from "@/core/api-info.js";

function hasRiskyQuantifiers(pattern) {
  const groups = [];
  let escaped = false;
  let inCharacterClass = false;
  let quantifierCount = 0;

  for (let index = 0; index < pattern.length; index += 1) {
    const character = pattern[index];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (character === "\\") {
      escaped = true;
      continue;
    }
    if (character === "[") {
      inCharacterClass = true;
      continue;
    }
    if (character === "]" && inCharacterClass) {
      inCharacterClass = false;
      continue;
    }
    if (inCharacterClass) continue;

    if (character === "(") {
      groups.push(false);
      if (
        pattern[index + 1] === "?" &&
        [":", "=", "!"].includes(pattern[index + 2])
      ) {
        index += 2;
      } else if (pattern[index + 1] === "?" && pattern[index + 2] === "<") {
        const closingBracket = pattern.indexOf(">", index + 3);
        if (closingBracket !== -1) index = closingBracket;
      }
    } else if (character === "|") {
      for (let group = 0; group < groups.length; group += 1)
        groups[group] = true;
    } else if (
      character === "+" ||
      character === "*" ||
      character === "?" ||
      character === "{"
    ) {
      quantifierCount += 1;
      for (let group = 0; group < groups.length; group += 1)
        groups[group] = true;
    } else if (character === ")") {
      const complex = groups.pop();
      const next = pattern[index + 1];
      if (
        complex &&
        (next === "+" || next === "*" || next === "?" || next === "{")
      )
        return true;
      if (complex && groups.length > 0) groups[groups.length - 1] = true;
    }
  }

  return quantifierCount > 2;
}

export default {
  name: "regex-test",
  description: "Tests a bounded regular expression against text.",
  version: "1.0.0",
  method: "GET",
  path: "/regex/test",
  pathArgs: {},
  queryParams: {
    p: {
      required: true,
      requiredTypes: ["String"],
      description: "Regular expression pattern",
    },
    v: {
      required: true,
      requiredTypes: ["String"],
      description: "Input value",
    },
    f: {
      requiredTypes: ["String"],
      default: "",
      description: "Regular expression flags",
    },
  },
  headers: {},
  possibleErrors: [
    POSSIBLE_ERRORS.invalidRequest,
    POSSIBLE_ERRORS.regexPatternRestricted,
  ],
  extraDocInfo: {
    limits: { patternLength: 128, inputLength: 512, quantifiers: 2 },
  },

  async handler({ args }) {
    const { p, v, f } = args.query;
    if (p.length > 128 || v.length > 512)
      return errorResponse(
        "Pattern or input exceeds the allowed length",
        1,
        400,
      );
    if (hasRiskyQuantifiers(p)) {
      return errorResponse(
        "Nested or repeated quantified groups are not supported",
        8,
        400,
      );
    }
    try {
      const expression = new RegExp(p, f);
      const matches = [
        ...v.matchAll(
          new RegExp(
            expression.source,
            expression.flags.includes("g")
              ? expression.flags
              : `${expression.flags}g`,
          ),
        ),
      ];
      return jsonResponse({
        matched: matches.length > 0,
        matches: matches.map((match) => match[0]),
      });
    } catch (error) {
      if (error instanceof SyntaxError)
        return errorResponse("Invalid regular expression or flags", 1, 400);
      throw error;
    }
  },
};
