import { errorResponse } from "./response";
import { POSSIBLE_ERRORS } from "./api-info";
import { CONFIG } from "./config";

function matchesSchemaType(value, type) {
  switch (type) {
    case "array":
      return Array.isArray(value);
    case "integer":
      return typeof value === "number" && Number.isInteger(value);
    case "number":
      return typeof value === "number" && Number.isFinite(value);
    case "null":
      return value === null;
    case "object":
      return (
        value !== null && typeof value === "object" && !Array.isArray(value)
      );
    case "string":
      return typeof value === "string";
    case "boolean":
      return typeof value === "boolean";
    default:
      throw new TypeError(`Unsupported request body schema type: ${type}.`);
  }
}

function validateJsonSchema(value, schema, fieldName) {
  const types =
    schema.type === undefined
      ? []
      : Array.isArray(schema.type)
        ? schema.type
        : [schema.type];
  if (
    types.length > 0 &&
    !types.some((type) => matchesSchemaType(value, type))
  ) {
    return `Request body field "${fieldName}" must be ${types.join(" or ")}`;
  }

  if (
    schema.enum &&
    !schema.enum.some((allowed) => Object.is(value, allowed))
  ) {
    return `Request body field "${fieldName}" must be one of the allowed values`;
  }

  if (typeof value === "number") {
    if (schema.minimum !== undefined && value < schema.minimum) {
      return `Request body field "${fieldName}" must be at least ${schema.minimum}`;
    }
    if (schema.maximum !== undefined && value > schema.maximum) {
      return `Request body field "${fieldName}" must be at most ${schema.maximum}`;
    }
  }

  if (typeof value === "string") {
    if (schema.minLength !== undefined && value.length < schema.minLength) {
      return `Request body field "${fieldName}" must contain at least ${schema.minLength} characters`;
    }
    if (schema.maxLength !== undefined && value.length > schema.maxLength) {
      return `Request body field "${fieldName}" must contain at most ${schema.maxLength} characters`;
    }
  }

  return null;
}

export async function readRequestBody(
  request,
  limit = CONFIG.limits.requestBodyBytes,
) {
  const contentLength = Number(request.headers.get("Content-Length"));
  if (Number.isFinite(contentLength) && contentLength > limit) {
    return {
      error: errorResponse("Request body exceeds the allowed size", 1, 413),
    };
  }

  const reader = request.body?.getReader();
  if (!reader) {
    return { bytes: new Uint8Array() };
  }

  const chunks = [];
  let totalLength = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalLength += value.byteLength;
    if (totalLength > limit) {
      await reader.cancel();
      return {
        error: errorResponse("Request body exceeds the allowed size", 1, 413),
      };
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { bytes };
}

export async function readJsonBody(request, schema = {}) {
  if (
    !request.headers
      .get("Content-Type")
      ?.toLowerCase()
      .startsWith("application/json")
  ) {
    return {
      error: errorResponse("Content-Type must be application/json", 1, 415),
    };
  }

  const body = await readRequestBody(request);
  if (body.error) return body;

  try {
    const value = JSON.parse(new TextDecoder().decode(body.bytes));
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      return {
        error: errorResponse("JSON request body must be an object", 1, 400),
      };
    }
    const bodySchema = schema ?? {};
    for (const field of bodySchema.required ?? []) {
      if (!Object.hasOwn(value, field)) {
        return {
          error: errorResponse(
            `Missing required request body field "${field}"`,
            POSSIBLE_ERRORS.missingRequiredField.code,
            POSSIBLE_ERRORS.missingRequiredField.httpStatus,
          ),
        };
      }
    }
    for (const [field, fieldSchema] of Object.entries(
      bodySchema.properties ?? {},
    )) {
      if (!Object.hasOwn(value, field)) {
        if (Object.hasOwn(fieldSchema, "default")) {
          value[field] = fieldSchema.default;
        }
        continue;
      }

      const validationMessage = validateJsonSchema(
        value[field],
        fieldSchema,
        field,
      );
      if (validationMessage) {
        const properties = Array.isArray(fieldSchema.enum)
          ? { values: fieldSchema.enum }
          : undefined;
        return {
          error: errorResponse(validationMessage, 1, 400, properties),
        };
      }
    }
    return { value };
  } catch (error) {
    if (error instanceof SyntaxError) {
      return {
        error: errorResponse("Request body contains invalid JSON", 1, 400),
      };
    }
    throw error;
  }
}
