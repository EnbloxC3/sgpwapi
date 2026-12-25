import { readJsonBody } from "@/core/request.js";
import { jsonResponse } from "@/core/response.js";
import { POSSIBLE_ERRORS } from "@/core/api-info.js";

export default {
  name: "json-format-post",
  description: "Formats a JSON request body.",
  version: "1.0.0",
  method: "POST",
  path: "/json/format",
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
    shape: { value: "Any JSON value", indent: "Optional integer 0-8" },
    schema: {
      type: "object",
      required: ["value"],
      properties: {
        value: {},
        indent: { type: "integer", minimum: 0, maximum: 8, default: 2 },
      },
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
    return jsonResponse({
      value: JSON.stringify(body.value.value, null, body.value.indent),
    });
  },
};
