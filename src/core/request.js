import { errorResponse } from "./response.js";
import { POSSIBLE_ERRORS } from "./api-info.js";

const JSON_BODY_LIMIT = 1_048_576;

export async function readRequestBody(request, limit = JSON_BODY_LIMIT) {
  const contentLength = Number(request.headers.get("Content-Length"));
  if (Number.isFinite(contentLength) && contentLength > limit) {
    return { error: errorResponse("Request body exceeds the allowed size", 1, 413) };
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
      return { error: errorResponse("Request body exceeds the allowed size", 1, 413) };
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
  if (!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json")) {
    return {
      error: errorResponse("Content-Type must be application/json", 1, 415)
    };
  }

  const body = await readRequestBody(request);
  if (body.error) return body;

  try {
    const value = JSON.parse(new TextDecoder().decode(body.bytes));
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      return { error: errorResponse("JSON request body must be an object", 1, 400) };
    }
    for (const field of schema.required ?? []) {
      if (!Object.hasOwn(value, field)) {
        return {
          error: errorResponse(
            `Missing required request body field "${field}"`,
            POSSIBLE_ERRORS.missingRequiredField.code,
            POSSIBLE_ERRORS.missingRequiredField.httpStatus
          )
        };
      }
    }
    return { value };
  } catch (error) {
    if (error instanceof SyntaxError) {
      return { error: errorResponse("Request body contains invalid JSON", 1, 400) };
    }
    throw error;
  }
}
