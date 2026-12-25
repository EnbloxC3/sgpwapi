import { readJsonBody } from "@/core/request.js";
import { jsonResponse } from "@/core/response.js";
import { POSSIBLE_ERRORS } from "@/core/api-info.js";

export default {
  name: "json-validate",
  description: "Validates JSON syntax provided as a string.",
  version: "1.0.0",
  method: "POST",
  path: "/json/validate",
  pathArgs: {},
  queryParams: {},
  headers: {
    "Content-Type": {
      required: true,
      description: "application/json request body",
    },
  },
  requestBody: {
    contentType: "application/json",
    shape: { value: "JSON text string" },
    schema: {
      type: "object",
      required: ["value"],
      properties: { value: { type: "string" } },
    },
  },
  possibleErrors: [
    POSSIBLE_ERRORS.invalidRequest,
    POSSIBLE_ERRORS.requestBodyTooLarge,
    POSSIBLE_ERRORS.unsupportedMediaType,
  ],

  async handler({ request, requestBodySchema }) {
    const body = await readJsonBody(request, requestBodySchema);
    if (body.error) return body.error;
    try {
      JSON.parse(body.value.value);
      return jsonResponse({ valid: true });
    } catch (error) {
      if (error instanceof SyntaxError) return jsonResponse({ valid: false });
      throw error;
    }
  },
};
