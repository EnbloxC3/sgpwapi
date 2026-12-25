import config from "$/sgpwapi.json" with { type: "json" };

function assertObject(value, name) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError(`Configuration "${name}" must be an object.`);
  }
}

function assertStringArray(value, name, pattern = null) {
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    value.some(
      (item) => typeof item !== "string" || (pattern && !pattern.test(item)),
    )
  ) {
    throw new TypeError(
      `Configuration "${name}" must be a non-empty string array.`,
    );
  }
}

function assertPositiveInteger(value, name, allowZero = false) {
  if (!Number.isSafeInteger(value) || (allowZero ? value < 0 : value < 1)) {
    throw new TypeError(
      `Configuration "${name}" must be a ${allowZero ? "non-negative" : "positive"} safe integer.`,
    );
  }
}

function validateConfig(value) {
  assertObject(value, "root");
  assertObject(value.http, "http");
  assertObject(value.cors, "cors");
  assertObject(value.router, "router");
  assertObject(value.limits, "limits");
  if (value.modules !== undefined) {
    assertObject(value.modules, "modules");
    for (const [name, settings] of Object.entries(value.modules)) {
      assertObject(settings, `modules.${name}`);
      if (
        settings.enabled !== undefined &&
        typeof settings.enabled !== "boolean"
      ) {
        throw new TypeError(
          `Configuration "modules.${name}.enabled" must be a boolean.`,
        );
      }
      if (settings.options !== undefined) {
        assertObject(settings.options, `modules.${name}.options`);
      }
    }
  }
  if (value.plugins !== undefined) {
    assertObject(value.plugins, "plugins");
    for (const key of ["enabled", "access"]) {
      if (
        value.plugins[key] !== undefined &&
        typeof value.plugins[key] !== "boolean"
      ) {
        throw new TypeError(
          `Configuration "plugins.${key}" must be a boolean.`,
        );
      }
    }
  }

  assertStringArray(
    value.http.allowedMethods,
    "http.allowedMethods",
    /^[A-Z]+$/,
  );
  if (
    new Set(value.http.allowedMethods).size !== value.http.allowedMethods.length
  ) {
    throw new TypeError(
      'Configuration "http.allowedMethods" cannot contain duplicates.',
    );
  }
  if (typeof value.router.preflight !== "boolean") {
    throw new TypeError('Configuration "router.preflight" must be a boolean.');
  }
  if (
    value.router.preflight &&
    !value.http.allowedMethods.includes("OPTIONS")
  ) {
    throw new TypeError(
      'Configuration "http.allowedMethods" must include OPTIONS when "router.preflight" is enabled.',
    );
  }

  assertStringArray(value.cors.allowedOrigins, "cors.allowedOrigins");
  if (value.cors.allowedOrigins.includes("*")) {
    if (value.cors.allowedOrigins.length !== 1) {
      throw new TypeError(
        'Configuration "cors.allowedOrigins" cannot combine "*" with specific origins.',
      );
    }
  } else {
    for (const origin of value.cors.allowedOrigins) {
      let parsedOrigin;
      try {
        parsedOrigin = new URL(origin);
      } catch {
        throw new TypeError(
          `Configuration "cors.allowedOrigins" contains an invalid origin: "${origin}".`,
        );
      }
      if (
        !["http:", "https:"].includes(parsedOrigin.protocol) ||
        parsedOrigin.origin !== origin
      ) {
        throw new TypeError(
          `Configuration "cors.allowedOrigins" contains an invalid origin: "${origin}".`,
        );
      }
    }
  }

  assertStringArray(
    value.cors.allowedHeaders,
    "cors.allowedHeaders",
    /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/,
  );
  assertPositiveInteger(value.cors.maxAgeSeconds, "cors.maxAgeSeconds", true);

  if (!["strict", "ignore"].includes(value.router.trailingSlash)) {
    throw new TypeError(
      'Configuration "router.trailingSlash" must be "strict" or "ignore".',
    );
  }

  assertPositiveInteger(
    value.limits.requestBodyBytes,
    "limits.requestBodyBytes",
  );
  assertPositiveInteger(
    value.limits.queryValueLength,
    "limits.queryValueLength",
  );
  assertPositiveInteger(
    value.limits.imageUploadBytes,
    "limits.imageUploadBytes",
  );

  return value;
}

function deepFreeze(value) {
  for (const child of Object.values(value)) {
    if (child && typeof child === "object" && !Object.isFrozen(child)) {
      deepFreeze(child);
    }
  }
  return Object.freeze(value);
}

export const CONFIG = deepFreeze(validateConfig(config));
