import { CONFIG } from "./config.js";
import { API_PROPERTIES, ERROR_TYPES } from "./api-info.js";

const HTTP_METHODS = new Set(
  CONFIG.http.allowedMethods.map((method) => method.toLowerCase()),
);

function schemaForType(type, definition) {
  const schema = {
    String: { type: "string" },
    Integer: { type: "integer" },
    Float: { type: "number" },
    Bool: { type: "boolean" },
    Object: { type: "object" },
    Array: { type: "array", items: { type: "string" } },
    Enum: { type: "string" },
    Any: {},
  }[type];

  if (!schema) {
    throw new TypeError(`Unsupported OpenAPI parameter type: ${type}.`);
  }
  if (type === "Enum" && definition.values) {
    return { ...schema, enum: definition.values };
  }
  return schema;
}

function parameterSchema(definition = {}) {
  const types = definition.requiredTypes?.length
    ? definition.requiredTypes
    : ["Any"];
  const schemas = types.map((type) => schemaForType(type, definition));
  const schema = schemas.length === 1 ? schemas[0] : { anyOf: schemas };

  if (Object.hasOwn(definition, "default")) {
    schema.default = definition.default;
  }
  return schema;
}

function pathParameters(route) {
  return [...route.path.matchAll(/:([A-Za-z][A-Za-z0-9_]*)/g)].map(
    ([, name]) => ({
      name,
      in: "path",
      required: true,
      description: route.pathArgs?.[name]?.description,
      schema: parameterSchema(route.pathArgs?.[name]),
    }),
  );
}

function requestBodyFor(route) {
  const requestBody = route.requestBody;
  if (!requestBody) return undefined;
  if (requestBody.content) {
    return {
      required: true,
      content: requestBody.content,
    };
  }

  const contentType = requestBody.contentType ?? "application/json";
  return {
    required: true,
    content: {
      [contentType]: {
        schema: requestBody.schema ?? {
          type: "object",
          description: JSON.stringify(requestBody.shape ?? {}),
        },
      },
    },
  };
}

function responseMediaTypes(contentType) {
  const contentTypes = Array.isArray(contentType) ? contentType : [contentType];
  return [
    ...new Set(
      contentTypes.flatMap((value) =>
        [
          ...String(value ?? "").matchAll(
            /\b(?:application|text|image)\/[a-z0-9.+*-]+\b/gi,
          ),
        ].map(([mediaType]) => mediaType.toLowerCase()),
      ),
    ),
  ];
}

function successSchema(mediaType) {
  if (mediaType === "application/json") return { type: "object" };
  if (mediaType.startsWith("image/png") || mediaType === "image/x-icon") {
    return { type: "string", format: "binary" };
  }
  return { type: "string" };
}

function errorResponses(errors = []) {
  const grouped = new Map();
  for (const error of errors) {
    const status = String(error.httpStatus);
    const group = grouped.get(status) ?? [];
    group.push(error);
    grouped.set(status, group);
  }

  return Object.fromEntries(
    [...grouped].map(([status, group]) => [
      status,
      {
        description: [...new Set(group.map((error) => error.description))].join(
          " ",
        ),
        content: {
          "application/json": {
            schema: {
              $ref: "#/components/schemas/ApiError",
            },
          },
        },
      },
    ]),
  );
}

function successResponses(route) {
  if (route.successResponses) return { ...route.successResponses };

  return {
    200: {
      description: route.extraDocInfo?.responseFields
        ? `Successful response. Fields: ${route.extraDocInfo.responseFields.join(", ")}`
        : "Successful response.",
    },
  };
}

function combineResponses(success, errors) {
  for (const [status, errorResponse] of Object.entries(errors)) {
    const existing = success[status];
    if (!existing) {
      success[status] = errorResponse;
      continue;
    }

    success[status] = {
      ...errorResponse,
      ...existing,
      description: [existing.description, errorResponse.description]
        .filter(Boolean)
        .join(" "),
      content: {
        ...errorResponse.content,
        ...existing.content,
      },
    };
  }
  return success;
}

export function createOpenApiDocument(routes) {
  const paths = {};

  for (const route of routes) {
    const path = route.path.replace(/:([A-Za-z][A-Za-z0-9_]*)/g, "{$1}");
    const method = route.method.toLowerCase();
    if (!HTTP_METHODS.has(method)) continue;

    const operation = {
      operationId: route.name,
      summary: route.description,
      parameters: [
        ...pathParameters(route),
        ...Object.entries(route.queryParams ?? {}).map(
          ([name, definition]) => ({
            name,
            in: "query",
            required: Boolean(definition.required),
            description: definition.description,
            schema: parameterSchema(definition),
            ...(definition.requiredTypes?.includes("Array")
              ? { "x-array-separator": "%1F" }
              : {}),
          }),
        ),
        ...Object.entries(route.headers ?? {})
          .filter(([name]) => name.toLowerCase() !== "content-type")
          .map(([name, definition]) => ({
            name,
            in: "header",
            required: Boolean(definition.required),
            description: definition.description,
            schema: parameterSchema(definition),
          })),
      ],
      responses: combineResponses(
        successResponses(route),
        errorResponses(route.possibleErrors),
      ),
      tags: [route.path.split("/").filter(Boolean)[0] ?? "API"],
    };

    const mediaTypes = responseMediaTypes(route.responseContentType);
    if (mediaTypes.length > 0 && operation.responses["200"]) {
      operation.responses["200"].content = Object.fromEntries(
        mediaTypes.map((mediaType) => [
          mediaType,
          { schema: successSchema(mediaType) },
        ]),
      );
    }

    if (route.extraDocInfo && Object.keys(route.extraDocInfo).length > 0) {
      operation["x-extra-doc-info"] = route.extraDocInfo;
    }

    const requestBody = requestBodyFor(route);
    if (requestBody) operation.requestBody = requestBody;

    paths[path] ??= {};
    paths[path][method] = operation;
  }

  return {
    openapi: "3.1.0",
    info: {
      title: API_PROPERTIES.name,
      version: API_PROPERTIES.version,
      description: API_PROPERTIES.description,
    },
    paths,
    components: {
      schemas: {
        ApiError: {
          type: "object",
          required: ["error"],
          properties: {
            error: {
              type: "object",
              required: ["message", "code"],
              properties: {
                message: { type: "string" },
                code: {
                  type: "integer",
                  enum: ERROR_TYPES.filter(({ code }) => code !== 0).map(
                    ({ code }) => code,
                  ),
                },
              },
            },
          },
        },
      },
    },
  };
}
