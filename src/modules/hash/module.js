import { errorResponse, jsonResponse } from "@/core/response.js";

export default {
  name: "hash",
  description: "Generates a cryptographic digest of input text.",
  version: "1.0.0",
  method: "GET",
  path: "/hash",
  pathArgs: {},
  queryParams: {
    v: {
      required: true,
      requiredTypes: ["String"],
      description: "Input value",
    },
    a: {
      requiredTypes: ["Enum"],
      values: ["SHA-256", "SHA-384", "SHA-512"],
      default: "SHA-256",
      description: "Hash algorithm",
    },
    e: {
      requiredTypes: ["Enum"],
      values: ["hex", "base64"],
      default: "hex",
      description: "Output encoding",
    },
  },
  headers: {},
  extraDocInfo: {},

  async handler({ args }) {
    const { v, a, e } = args.query;
    const digest = new Uint8Array(
      await crypto.subtle.digest(a, new TextEncoder().encode(v)),
    );
    let hash;
    if (e === "hex") {
      hash = Array.from(digest, (byte) =>
        byte.toString(16).padStart(2, "0"),
      ).join("");
    } else {
      let binary = "";
      for (const byte of digest) binary += String.fromCharCode(byte);
      hash = btoa(binary);
    }
    return jsonResponse({ hash, algorithm: a, encoding: e });
  },
};
