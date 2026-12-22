import { API_VERSION } from "./api-info.js";
import { CONFIG } from "./config.js";

export function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8"
    }
  });
}

export function errorResponse(message, code, status, properties) {
  return jsonResponse(
    {
      error: { message, code },
      ...(properties ? { properties } : {}),
    },
    status,
  );
}

function appendVary(headers, value) {
  const currentValues = (headers.get("Vary") ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  if (!currentValues.some((item) => item.toLowerCase() === value.toLowerCase())) {
    currentValues.push(value);
  }
  headers.set("Vary", currentValues.join(", "));
}

function applyCorsHeaders(headers, request) {
  const { allowedOrigins, allowedHeaders, maxAgeSeconds } = CONFIG.cors;
  const requestOrigin = request?.headers.get("Origin");
  const allowOrigin = allowedOrigins.includes("*")
    ? "*"
    : allowedOrigins.includes(requestOrigin)
      ? requestOrigin
      : null;

  if (allowOrigin) {
    headers.set("Access-Control-Allow-Origin", allowOrigin);
  } else {
    headers.delete("Access-Control-Allow-Origin");
  }

  headers.set("Access-Control-Allow-Methods", CONFIG.http.allowedMethods.join(", "));
  headers.set("Access-Control-Allow-Headers", allowedHeaders.join(", "));
  headers.set("Access-Control-Max-Age", String(maxAgeSeconds));

  if (!allowedOrigins.includes("*")) appendVary(headers, "Origin");
}

export async function withCors(response, endpointVersion, request) {
  let responseToWrap = response;
  const contentType = response.headers.get("Content-Type")?.toLowerCase() ?? "";
  if (
    response.status >= 400
    && contentType.includes("application/json")
    && !response.bodyUsed
  ) {
    const body = await response.clone().json();
    if (body?.error && typeof body.error === "object") {
      const existingProperties = body.properties
        && typeof body.properties === "object"
        && !Array.isArray(body.properties)
        ? body.properties
        : {};
      const properties = {
        ...existingProperties,
        api_version: API_VERSION,
      };
      if (typeof endpointVersion === "string" && endpointVersion.length > 0) {
        properties.endpoint_version = endpointVersion;
      }
      responseToWrap = new Response(JSON.stringify({ ...body, properties }), {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      });
    }
  }

  const headers = new Headers(responseToWrap.headers);
  applyCorsHeaders(headers, request);

  return new Response(responseToWrap.body, {
    status: responseToWrap.status,
    statusText: responseToWrap.statusText,
    headers
  });
}

export function corsPreflightResponse(request) {
  const headers = new Headers({ Vary: "Access-Control-Request-Headers" });
  applyCorsHeaders(headers, request);
  return new Response(null, { status: 204, headers });
}
