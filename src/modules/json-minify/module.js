import { readJsonBody } from "../../core/request.js";
import { jsonResponse } from "../../core/response.js";
import { POSSIBLE_ERRORS } from "../../core/api-info.js";

export default {
  name: "json-minify",
  description: "Removes unnecessary whitespace from a JSON value.",
  version: "1.0.0",
  method: "POST",
  path: "/json/minify",
  pathArgs: {},
  queryParams: {},
  headers: {
    "Content-Type": { required: true, description: "application/json request body" }
  },
  extraDocInfo: {
    requestBody: {
      contentType: "application/json",
      shape: { value: "Any JSON value" },
      schema: {
        type: "object",
        required: ["value"],
        properties: { value: {} }
      }
    }
  },
  possibleErrors: [
    POSSIBLE_ERRORS.invalidRequest,
    POSSIBLE_ERRORS.requestBodyTooLarge,
    POSSIBLE_ERRORS.unsupportedMediaType
  ],

  async handler({ request, requestBodySchema }) {
    const body = await readJsonBody(request, requestBodySchema);
    if (body.error) return body.error;
    return jsonResponse({ value: JSON.stringify(body.value.value) });
  }
};
