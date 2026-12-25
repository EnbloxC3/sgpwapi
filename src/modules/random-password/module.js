import { errorResponse, jsonResponse } from "@/core/response.js";
import { randomIndex } from "@/core/random.js";

const GROUPS = {
  uppercase: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  lowercase: "abcdefghijklmnopqrstuvwxyz",
  numbers: "0123456789",
  symbols: "!@#$%^&*()-_=+[]{};:,.?",
};

export default {
  name: "random-password",
  description: "Generates a cryptographically secure random password.",
  version: "1.0.0",
  method: "GET",
  path: "/random/password",
  pathArgs: {},
  queryParams: {
    l: {
      requiredTypes: ["Integer"],
      default: 16,
      description: "Password length",
    },
    u: {
      requiredTypes: ["Bool"],
      default: true,
      description: "Include uppercase letters",
    },
    w: {
      requiredTypes: ["Bool"],
      default: true,
      description: "Include lowercase letters",
    },
    n: {
      requiredTypes: ["Bool"],
      default: true,
      description: "Include numbers",
    },
    s: {
      requiredTypes: ["Bool"],
      default: true,
      description: "Include symbols",
    },
  },
  headers: {},
  extraDocInfo: {},

  async handler({ args }) {
    const { l, u, w, n, s } = args.query;
    if (l < 1 || l > 128)
      return errorResponse("length must be between 1 and 128", 1, 400);
    const groups = [
      u && GROUPS.uppercase,
      w && GROUPS.lowercase,
      n && GROUPS.numbers,
      s && GROUPS.symbols,
    ].filter(Boolean);
    if (groups.length === 0)
      return errorResponse(
        "At least one character group must be enabled",
        1,
        400,
      );
    if (l < groups.length)
      return errorResponse(
        "length must be at least the number of enabled character groups",
        1,
        400,
      );

    const allCharacters = groups.join("");
    const characters = groups.map((group) => group[randomIndex(group.length)]);
    while (characters.length < l)
      characters.push(allCharacters[randomIndex(allCharacters.length)]);
    for (let index = characters.length - 1; index > 0; index -= 1) {
      const swapIndex = randomIndex(index + 1);
      [characters[index], characters[swapIndex]] = [
        characters[swapIndex],
        characters[index],
      ];
    }
    return jsonResponse({ password: characters.join("") });
  },
};
