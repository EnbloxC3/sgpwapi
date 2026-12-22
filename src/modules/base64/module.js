import { errorResponse, jsonResponse } from "../../core/response.js";

function encodeBase64(value, urlSafe) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const encoded = btoa(binary);
  return urlSafe
    ? encoded.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "")
    : encoded;
}

function decodeBase64(value, urlSafe) {
  let normalized = urlSafe
    ? value.replace(/-/g, "+").replace(/_/g, "/")
    : value;
  if (
    !/^[A-Za-z0-9+/]*={0,2}$/.test(normalized) ||
    /=/.test(normalized.slice(0, -2))
  ) {
    throw new TypeError("Invalid Base64 input");
  }
  normalized = normalized.replace(/=+$/g, "");
  if (normalized.length % 4 === 1) throw new TypeError("Invalid Base64 input");
  normalized += "=".repeat((4 - (normalized.length % 4)) % 4);
  const decoded = atob(normalized);
  const bytes = Uint8Array.from(decoded, (character) =>
    character.charCodeAt(0),
  );
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

export default {
  name: "base64",
  description: "Encodes or decodes UTF-8 text with Base64 or Base64URL.",
  version: "1.0.0",
  method: "GET",
  path: "/base64",
  pathArgs: {},
  queryParams: {
    v: {
      required: true,
      requiredTypes: ["String"],
      description: "Input value",
    },
    a: {
      requiredTypes: ["Enum"],
      values: ["encode", "decode"],
      default: "encode",
      description: "Encoding action",
    },
    u: {
      requiredTypes: ["Bool"],
      default: false,
      description: "Use Base64URL encoding",
    },
  },
  headers: {},
  extraDocInfo: {},

  async handler({ args }) {
    const { v, a, u } = args.query;
    try {
      return jsonResponse({
        value: a === "encode" ? encodeBase64(v, u) : decodeBase64(v, u),
        action: a,
        urlSafe: u,
      });
    } catch (error) {
      if (error instanceof TypeError || error instanceof DOMException) {
        return errorResponse(
          "Invalid Base64 input or invalid UTF-8 data",
          1,
          400,
        );
      }
      throw error;
    }
  },
};
