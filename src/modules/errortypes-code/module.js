import { ERROR_TYPES, POSSIBLE_ERRORS } from "../../core/api-info.js";
import { errorResponse, jsonResponse } from "../../core/response.js";

export default {
  name: "errortypes-code",
  description: "Returns details for one API error type.",
  version: "1.0.0",
  method: "GET",
  path: "/errortypes/:code",
  pathArgs: {
    code: {
      required: true,
      requiredTypes: ["Integer"],
      description: "Error type code",
    },
  },
  queryParams: {},
  headers: {},
  extraDocInfo: {},
  possibleErrors: [
    POSSIBLE_ERRORS.invalidRequest,
    POSSIBLE_ERRORS.contentNotFound,
  ],

  async handler({ args }) {
    const errorType = ERROR_TYPES.find(({ code }) => code === args.path.code);
    if (!errorType) return errorResponse("Unknown error type", 2, 404);
    return jsonResponse(errorType);
  },
};
