import { findModule, getModuleMetadata } from "../../core/documentation.js";
import { errorResponse, jsonResponse } from "../../core/response.js";
import { POSSIBLE_ERRORS } from "../../core/api-info.js";

export default {
  name: "document-endpoint",
  description: "Returns a module definition by its name.",
  version: "1.0.0",
  method: "GET",
  path: "/document/:endpoint",
  pathArgs: {
    endpoint: {
      required: true,
      requiredTypes: ["String"],
      description: "Module name"
    }
  },
  queryParams: {},
  headers: {},
  extraDocInfo: {},
  possibleErrors: [
    POSSIBLE_ERRORS.invalidRequest,
    POSSIBLE_ERRORS.contentNotFound
  ],

  async handler({ args, router }) {
    const module = findModule(router, args.path.endpoint);
    if (!module) return errorResponse("Unknown endpoint", 2, 404);
    return jsonResponse(getModuleMetadata(module));
  }
};
