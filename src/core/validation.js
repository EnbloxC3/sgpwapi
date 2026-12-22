import { errorResponse } from "./response.js";
import { ARRAY_SEPARATOR, POSSIBLE_ERRORS } from "./api-info.js";
import { CONFIG } from "./config.js";

const VALID_TYPES = new Set([
  "String",
  "Integer",
  "Float",
  "Bool",
  "Object",
  "Array",
  "Enum",
  "Any",
]);
function parseValue(value, definition) {
  const types = definition.requiredTypes?.length
    ? definition.requiredTypes
    : ["Any"];

  if (definition.values && !definition.values.includes(value)) {
    return { valid: false, types };
  }

  for (const type of types) {
    if (!VALID_TYPES.has(type)) {
      throw new TypeError(`Unsupported metadata argument type: ${type}.`);
    }

    if (type === "Any" || type === "String" || type === "Enum") {
      return { valid: true, value };
    }
    if (type === "Bool") {
      if (value === "true" || value === "1")
        return { valid: true, value: true };
      if (value === "false" || value === "0")
        return { valid: true, value: false };
    }
    if (type === "Integer" && /^[+-]?\d+$/.test(value)) {
      const parsed = Number(value);
      if (Number.isSafeInteger(parsed)) return { valid: true, value: parsed };
    }
    if (type === "Float" && value.trim() !== "") {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) return { valid: true, value: parsed };
    }
    if (type === "Array") {
      return { valid: true, value: value.split(ARRAY_SEPARATOR) };
    }
    if (type === "Object") {
      try {
        const parsed = JSON.parse(value);
        if (
          parsed !== null &&
          typeof parsed === "object" &&
          !Array.isArray(parsed)
        ) {
          return { valid: true, value: parsed };
        }
      } catch {
        return { valid: false, types };
      }
    }
  }

  return { valid: false, types };
}

function invalidTypeResponse(message, definition) {
  const properties = Array.isArray(definition.values)
    ? { values: definition.values }
    : undefined;
  return errorResponse(message, 1, 400, properties);
}

function validateGroup(
  definitions,
  readValue,
  groupName,
  output,
  isBareValue = () => false,
) {
  for (const [name, definition] of Object.entries(definitions ?? {})) {
    const values = readValue(name);
    if (values.length === 0) {
      if (definition.required) {
        return errorResponse(
          `Missing required ${groupName} "${name}"`,
          POSSIBLE_ERRORS.missingRequiredField.code,
          POSSIBLE_ERRORS.missingRequiredField.httpStatus,
        );
      }
      if (Object.hasOwn(definition, "default")) {
        output[name] = definition.default;
      }
      continue;
    }

    const value =
      isBareValue(name) && definition.requiredTypes?.includes("Bool")
        ? "true"
        : values[0];
    if (values.length !== 1 || value.length > CONFIG.limits.queryValueLength) {
      const types = definition.requiredTypes?.length
        ? definition.requiredTypes
        : ["Any"];
      return invalidTypeResponse(
        `Invalid type in ${groupName} "${name}", must be ${types.join(", ")}`,
        definition,
      );
    }

    const parsed = parseValue(value, definition);
    if (!parsed.valid) {
      return invalidTypeResponse(
        `Invalid type in ${groupName} "${name}", must be ${parsed.types.join(", ")}`,
        definition,
      );
    }
    output[name] = parsed.value;
  }
  return null;
}

export function validateArguments(module, pathValues, url, request) {
  const pathArgs = {};
  const queryParams = {};
  const headers = {};

  const pathError = validateGroup(
    module.pathArgs,
    (name) =>
      pathValues[name] === undefined ? [] : [String(pathValues[name])],
    "path argument",
    pathArgs,
  );
  if (pathError) return { error: pathError };

  const bareQueryNames = new Set(
    url.search
      .slice(1)
      .split("&")
      .filter((part) => part.length > 0 && !part.includes("="))
      .map((part) => new URLSearchParams(part).keys().next().value),
  );
  const queryError = validateGroup(
    module.queryParams,
    (name) => url.searchParams.getAll(name),
    "query parameter",
    queryParams,
    (name) => bareQueryNames.has(name),
  );
  if (queryError) return { error: queryError };

  const unknownQuery = [...new Set(url.searchParams.keys())].find(
    (name) => !Object.hasOwn(module.queryParams ?? {}, name),
  );
  if (unknownQuery !== undefined) {
    return {
      error: errorResponse(`Unknown query parameter "${unknownQuery}"`, 1, 400),
    };
  }

  for (const [name, definition] of Object.entries(module.headers ?? {})) {
    const value = request.headers.get(name);
    if (value === null) {
      if (definition.required) {
        return {
          error: errorResponse(
            `Missing required header "${name}"`,
            POSSIBLE_ERRORS.missingRequiredField.code,
            POSSIBLE_ERRORS.missingRequiredField.httpStatus,
          ),
        };
      }
      continue;
    }

    if (definition.requiredTypes?.length) {
      const parsed = parseValue(value, definition);
      if (!parsed.valid) {
        return {
          error: invalidTypeResponse(
            `Invalid type in header "${name}", must be ${parsed.types.join(", ")}`,
            definition,
          ),
        };
      }
      headers[name] = parsed.value;
    } else {
      headers[name] = value;
    }
  }

  return { args: { path: pathArgs, query: queryParams, headers } };
}
