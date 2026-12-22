import assert from "node:assert/strict";
import test from "node:test";
import { API_PROPERTIES } from "../src/core/api-info.js";
import { CONFIG } from "../src/core/config.js";
import { createRouter } from "../src/core/router.js";
import modules from "../src/generated/modules.js";

const apiRouter = createRouter(modules);

function expectedErrorProperties(endpointVersion) {
  return {
    api_version: API_PROPERTIES.version,
    ...(endpointVersion ? { endpoint_version: endpointVersion } : {}),
  };
}

function createTestModule(overrides = {}) {
  return {
    name: "probe",
    version: "1.0.0",
    method: "GET",
    path: "/probe/:id",
    pathArgs: {
      id: { required: true, requiredTypes: ["Integer"] },
    },
    queryParams: {
      q: { required: true, requiredTypes: ["String"] },
      enabled: { requiredTypes: ["Bool"], default: false },
      amount: { requiredTypes: ["Integer", "Float"] },
      object: { requiredTypes: ["Object"] },
      array: { requiredTypes: ["Array"] },
      mode: {
        requiredTypes: ["Enum"],
        values: ["fast", "safe"],
        default: "safe",
      },
    },
    headers: {
      "X-Test-Token": { required: true, requiredTypes: ["String"] },
    },
    extraDocInfo: {},
    async handler({ args }) {
      return Response.json({ args });
    },
    ...overrides,
  };
}

test("matches dynamic paths and parses arguments with defaults", async () => {
  const router = createRouter([createTestModule()]);
  const request = new Request(
    "https://sgpwapi.sgpwapi.workers.dev/probe/7?q=hello&enabled=0&amount=1.5&object=%7B%22ok%22%3Atrue%7D&array=first%1Fsecond%2Cthird&mode=fast",
    { headers: { "X-Test-Token": "token" } },
  );

  const response = await router.handle(request, {}, {});
  const { args } = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(args.path, { id: 7 });
  assert.deepEqual(args.query, {
    q: "hello",
    enabled: false,
    amount: 1.5,
    object: { ok: true },
    array: ["first", "second,third"],
    mode: "fast",
  });
  assert.equal(args.headers["X-Test-Token"], "token");
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), "*");
});

test("accepts all documented boolean forms", async () => {
  const router = createRouter([createTestModule()]);
  const cases = [
    ["enabled=true", true],
    ["enabled=1", true],
    ["enabled", true],
    ["enabled=false", false],
    ["enabled=0", false],
  ];

  for (const [input, expected] of cases) {
    const request = new Request(
      `https://sgpwapi.sgpwapi.workers.dev/probe/1?q=x&${input}`,
      {
        headers: { "X-Test-Token": "token" },
      },
    );
    const response = await router.handle(request, {}, {});
    const body = await response.json();
    assert.equal(body.args.query.enabled, expected);
  }

  const emptyValue = await router.handle(
    new Request("https://sgpwapi.sgpwapi.workers.dev/probe/1?q=x&enabled=", {
      headers: { "X-Test-Token": "token" },
    }),
    {},
    {},
  );
  assert.equal(emptyValue.status, 400);
  assert.equal((await emptyValue.json()).error.code, 1);

  const bareString = await router.handle(
    new Request("https://sgpwapi.sgpwapi.workers.dev/probe/1?q", {
      headers: { "X-Test-Token": "token" },
    }),
    {},
    {},
  );
  assert.equal((await bareString.json()).args.query.q, "");
});

test("uses the globally allowed methods to register routes", async () => {
  for (const method of CONFIG.http.allowedMethods.filter(
    (allowedMethod) =>
      !(CONFIG.router.preflight && allowedMethod === "OPTIONS"),
  )) {
    const router = createRouter([createTestModule({ method })]);
    const response = await router.handle(
      new Request("https://sgpwapi.sgpwapi.workers.dev/probe/1?q=x", {
        method,
        headers: { "X-Test-Token": "token" },
      }),
      {},
      {},
    );
    assert.equal(response.status, 200, `${method} should be routed`);
  }

  assert.throws(
    () => createRouter([createTestModule({ method: "TRACE" })]),
    /Unsupported HTTP method/,
  );
});

test("returns the specified structured error for invalid query types", async () => {
  const router = createRouter([createTestModule()]);
  const request = new Request(
    "https://sgpwapi.sgpwapi.workers.dev/probe/1?q=x&amount=nope",
    {
      headers: { "X-Test-Token": "token" },
    },
  );

  const response = await router.handle(request, {}, {});
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    error: {
      message:
        'Invalid type in query parameter "amount", must be Integer, Float',
      code: 1,
    },
    properties: expectedErrorProperties("1.0.0"),
  });
});

test("keeps supplied but invalid headers distinct from missing required headers", async () => {
  const router = createRouter([
    createTestModule({
      headers: {
        "X-Test-Token": { required: true, requiredTypes: ["Integer"] },
      },
    }),
  ]);
  const response = await router.handle(
    new Request("https://sgpwapi.sgpwapi.workers.dev/probe/1?q=x", {
      headers: { "X-Test-Token": "not-an-integer" },
    }),
    {},
    {},
  );

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    error: {
      message: 'Invalid type in header "X-Test-Token", must be Integer',
      code: 1,
    },
    properties: expectedErrorProperties("1.0.0"),
  });
});

test("rejects missing required arguments and unknown query parameters", async () => {
  const router = createRouter([createTestModule()]);
  const missing = await router.handle(
    new Request("https://sgpwapi.sgpwapi.workers.dev/probe/1", {
      headers: { "X-Test-Token": "token" },
    }),
    {},
    {},
  );
  const unknown = await router.handle(
    new Request(
      "https://sgpwapi.sgpwapi.workers.dev/probe/1?q=x&unexpected=1",
      { headers: { "X-Test-Token": "token" } },
    ),
    {},
    {},
  );

  assert.equal(missing.status, 400);
  const missingBody = await missing.json();
  assert.equal(missingBody.error.code, 9);
  assert.deepEqual(missingBody.properties, expectedErrorProperties("1.0.0"));
  assert.equal(
    missingBody.error.message,
    'Missing required query parameter "q"',
  );

  const missingHeader = await router.handle(
    new Request("https://sgpwapi.sgpwapi.workers.dev/probe/1?q=x"),
    {},
    {},
  );
  assert.equal(missingHeader.status, 400);
  const missingHeaderBody = await missingHeader.json();
  assert.deepEqual(missingHeaderBody.error, {
    message: 'Missing required header "X-Test-Token"',
    code: 9,
  });
  assert.deepEqual(
    missingHeaderBody.properties,
    expectedErrorProperties("1.0.0"),
  );

  assert.equal(unknown.status, 400);
  const unknownBody = await unknown.json();
  assert.equal(unknownBody.error.message, 'Unknown query parameter "unexpected"');
  assert.deepEqual(unknownBody.properties, expectedErrorProperties("1.0.0"));
});

test("validates request-body required fields using metadata and error code 9", async () => {
  const response = await apiRouter.handle(
    new Request("https://sgpwapi.sgpwapi.workers.dev/json/format", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ indent: 2 }),
    }),
    {},
    {},
  );

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    error: {
      message: 'Missing required request body field "value"',
      code: 9,
    },
    properties: expectedErrorProperties("1.0.0"),
  });

  const invalidValue = await apiRouter.handle(
    new Request("https://sgpwapi.sgpwapi.workers.dev/json/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ value: 42 }),
    }),
    {},
    {},
  );
  assert.equal(invalidValue.status, 400);
  assert.deepEqual(await invalidValue.json(), {
    error: {
      message: 'Request body field "value" must be string',
      code: 1,
    },
    properties: expectedErrorProperties("1.0.0"),
  });

  const invalidIndent = await apiRouter.handle(
    new Request("https://sgpwapi.sgpwapi.workers.dev/json/format", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ value: "x", indent: 9 }),
    }),
    {},
    {},
  );
  assert.equal(invalidIndent.status, 400);
  assert.deepEqual(await invalidIndent.json(), {
    error: {
      message: 'Request body field "indent" must be at most 8',
      code: 1,
    },
    properties: expectedErrorProperties("1.0.0"),
  });

  const defaultIndent = await apiRouter.handle(
    new Request("https://sgpwapi.sgpwapi.workers.dev/json/format", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ value: { a: 1 } }),
    }),
    {},
    {},
  );
  assert.deepEqual(await defaultIndent.json(), { value: '{\n  "a": 1\n}' });
});

test("returns a CORS preflight response with requested headers", async () => {
  const router = createRouter([createTestModule()]);
  const request = new Request("https://sgpwapi.sgpwapi.workers.dev/probe/1", {
    method: "OPTIONS",
    headers: {
      "Access-Control-Request-Headers": "X-Test-Token, Content-Type",
      "Access-Control-Request-Method": "GET",
    },
  });

  const response = await router.handle(request, {}, {});
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), "*");
  assert.equal(
    response.headers.get("Access-Control-Allow-Headers"),
    CONFIG.cors.allowedHeaders.join(", "),
  );
  assert.equal(
    response.headers.get("Access-Control-Allow-Methods"),
    CONFIG.http.allowedMethods.join(", "),
  );
  assert.equal(
    response.headers.get("Access-Control-Max-Age"),
    String(CONFIG.cors.maxAgeSeconds),
  );
});

test("returns structured 404 errors for unknown routes", async () => {
  const router = createRouter([createTestModule()]);
  const response = await router.handle(
    new Request("https://sgpwapi.sgpwapi.workers.dev/missing"),
    {},
    {},
  );

  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), {
    error: { message: "Unknown endpoint", code: 2 },
    properties: expectedErrorProperties(),
  });
});

test("omits endpoint version from errors when the route has no version", async () => {
  const router = createRouter([createTestModule({ version: undefined })]);
  const response = await router.handle(
    new Request("https://sgpwapi.sgpwapi.workers.dev/probe/1?q=x"),
    {},
    {},
  );
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.deepEqual(body.properties, expectedErrorProperties());
});

test("turns unexpected handler failures into a generic internal error response", async () => {
  const loggedErrors = [];
  const originalConsoleError = console.error;
  console.error = (...values) => loggedErrors.push(values);
  try {
    const router = createRouter([
      createTestModule({
        async handler() {
          throw new Error("private implementation detail");
        },
      }),
    ]);
    const response = await router.handle(
      new Request("https://sgpwapi.sgpwapi.workers.dev/probe/1?q=x", {
        headers: { "X-Test-Token": "token" },
      }),
      {},
      {},
    );
    const body = await response.json();

    assert.equal(response.status, 500);
    assert.deepEqual(body, {
      error: {
        message: "An unexpected internal error occurred.",
        code: 33414,
      },
      properties: expectedErrorProperties("1.0.0"),
    });
    assert.equal(response.headers.get("Access-Control-Allow-Origin"), "*");
    assert.equal(JSON.stringify(body).includes("private implementation detail"), false);
    assert.equal(loggedErrors.length, 1);
    assert.match(loggedErrors[0][0], /Unhandled API error/);
    assert.equal(loggedErrors[0][1].message, "private implementation detail");
  } finally {
    console.error = originalConsoleError;
  }
});

test("passes plugin configuration to handlers without publishing it as metadata", async () => {
  const pluginConfig = { greeting: "hello" };
  const router = createRouter([
    createTestModule({
      pluginConfig,
      async handler({ pluginConfig: receivedConfig }) {
        return Response.json({ pluginConfig: receivedConfig });
      },
    }),
  ]);
  const response = await router.handle(
    new Request("https://sgpwapi.sgpwapi.workers.dev/probe/1?q=x", {
      headers: { "X-Test-Token": "token" },
    }),
    {},
    {},
  );

  assert.deepEqual(await response.json(), { pluginConfig });
  assert.equal("pluginConfig" in router.getRoutes()[0], false);
});

test("rejects duplicate module names and equivalent dynamic routes at initialization", () => {
  const first = createTestModule();
  const duplicateName = createTestModule({ path: "/different" });
  assert.throws(
    () => createRouter([first, duplicateName]),
    /Duplicate API module name/,
  );

  const duplicateRoute = createTestModule({
    name: "other",
    path: "/probe/:otherId",
    pathArgs: { otherId: { required: true, requiredTypes: ["Integer"] } },
  });
  assert.throws(
    () => createRouter([first, duplicateRoute]),
    /Duplicate API route/,
  );
});

test("validates the real random endpoint using its module metadata", async () => {
  const response = await apiRouter.handle(
    new Request("https://sgpwapi.sgpwapi.workers.dev/random?min=2&max=A"),
    {},
    {},
  );

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    error: {
      message: 'Invalid type in query parameter "max", must be Integer, Float',
      code: 1,
    },
    properties: expectedErrorProperties("1.0.0"),
  });
});

test("random-choice uses the Array parameter type and Unit Separator delimiter", async () => {
  const url = new URL("https://sgpwapi.sgpwapi.workers.dev/random/choice");
  url.searchParams.set("i", "apple\u001fbanana\u001forange");
  url.searchParams.set("n", "3");

  const response = await apiRouter.handle(new Request(url), {}, {});
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(body.values.sort(), ["apple", "banana", "orange"]);

  const commaUrl = new URL("https://sgpwapi.sgpwapi.workers.dev/random/choice");
  commaUrl.searchParams.set("i", "apple,banana");
  const commaResponse = await apiRouter.handle(new Request(commaUrl), {}, {});
  assert.deepEqual((await commaResponse.json()).values, ["apple,banana"]);
});

test("documents endpoint metadata without exposing handlers", async () => {
  const response = await apiRouter.handle(
    new Request("https://sgpwapi.sgpwapi.workers.dev/document/uuid"),
    {},
    {},
  );
  const metadata = await response.json();

  assert.equal(metadata.name, "uuid");
  assert.equal(metadata.path, "/uuid");
  assert.deepEqual(metadata.queryParams, {});

  assert.equal("handler" in metadata, false);
  assert.ok(metadata.possibleErrors.some((error) => error.code === 33414));
});

test("uses API properties in the document index and OpenAPI metadata", async () => {
  const documentResponse = await apiRouter.handle(
    new Request("https://sgpwapi.sgpwapi.workers.dev/document"),
    {},
    {},
  );
  const apiDocument = await documentResponse.json();
  assert.equal(apiDocument.name, API_PROPERTIES.name);
  assert.equal(apiDocument.version, API_PROPERTIES.version);
  assert.equal(apiDocument.description, API_PROPERTIES.description);
  assert.ok(Array.isArray(apiDocument.routes));

  const openApiResponse = await apiRouter.handle(
    new Request("https://sgpwapi.sgpwapi.workers.dev/openapi.json"),
    {},
    {},
  );
  const openApi = await openApiResponse.json();
  assert.deepEqual(openApi.info, {
    title: API_PROPERTIES.name,
    version: API_PROPERTIES.version,
    description: API_PROPERTIES.description,
  });
});

test("echo returns the complete request metadata when b is enabled", async () => {
  const textResponse = await apiRouter.handle(
    new Request("https://sgpwapi.sgpwapi.workers.dev/echo?a=hello&b=false"),
    {},
    {},
  );
  assert.equal(await textResponse.text(), "hello");
  assert.equal(
    textResponse.headers.get("Content-Type"),
    "text/plain; charset=utf-8",
  );
  const response = await apiRouter.handle(
    new Request("https://sgpwapi.sgpwapi.workers.dev/echo?a=hello&b", {
      headers: { "X-Echo-Probe": "probe-value" },
    }),
    {},
    {},
  );
  const body = await response.json();

  assert.equal(response.headers.get("Content-Type"), "application/json; charset=utf-8");
  assert.deepEqual(body, {
    method: "GET",
    url: "https://sgpwapi.sgpwapi.workers.dev/echo?a=hello&b",
    headers: {
      "x-echo-probe": "probe-value",
    },
    cf: null,
  });
});

test("documents requestBody as a top-level module property", async () => {
  const response = await apiRouter.handle(
    new Request("https://sgpwapi.sgpwapi.workers.dev/document/json-format-post"),
    {},
    {},
  );
  const metadata = await response.json();

  assert.deepEqual(metadata.requestBody.schema.required, ["value"]);
  assert.equal(Object.hasOwn(metadata.extraDocInfo ?? {}, "requestBody"), false);
});

test("lists the Array type and describes its OpenAPI serialization", async () => {
  const typesResponse = await apiRouter.handle(
    new Request("https://sgpwapi.sgpwapi.workers.dev/types"),
    {},
    {},
  );
  const { types } = await typesResponse.json();
  assert.ok(types.some(({ name }) => name === "Array"));

  const openApiResponse = await apiRouter.handle(
    new Request("https://sgpwapi.sgpwapi.workers.dev/openapi.json"),
    {},
    {},
  );
  const document = await openApiResponse.json();
  const items = document.paths["/random/choice"].get.parameters.find(
    ({ name }) => name === "i",
  );
  assert.deepEqual(items.schema, { type: "array", items: { type: "string" } });
  assert.equal(items["x-array-separator"], "%1F");
});

test("uses possibleErrors declared by each module in API documentation", async () => {
  const dnsModule = modules.find((module) => module.name === "dns");
  const dnsRoute = apiRouter.getRoutes().find((route) => route.name === "dns");
  const response = await apiRouter.handle(
    new Request("https://sgpwapi.sgpwapi.workers.dev/document/dns"),
    {},
    {},
  );
  const metadata = await response.json();

  for (const error of dnsModule.possibleErrors) {
    assert.ok(dnsRoute.possibleErrors.some(({ code }) => code === error.code));
  }
  assert.ok(dnsRoute.possibleErrors.some((error) => error.httpStatus === 502));
  assert.ok(dnsRoute.possibleErrors.some((error) => error.code === 33414));
  assert.deepEqual(metadata.possibleErrors, dnsRoute.possibleErrors);

  const jsonFormatRoute = apiRouter.getRoutes().find(
    (route) => route.name === "json-format-post",
  );
  assert.ok(jsonFormatRoute.possibleErrors.some((error) => error.code === 9));
});

test("returns the API-specific error codes for specialized endpoint failures", async () => {
  const redirectStatus = await apiRouter.handle(
    new Request("https://sgpwapi.sgpwapi.workers.dev/http/redirect?u=https%3A%2F%2Fexample.com&s=200"),
    {},
    {},
  );
  assert.equal(redirectStatus.status, 400);
  assert.equal((await redirectStatus.json()).error.code, 4);

  const redirectTarget = await apiRouter.handle(
    new Request("https://sgpwapi.sgpwapi.workers.dev/http/redirect?u=http%3A%2F%2F127.0.0.1"),
    {},
    {},
  );
  assert.equal(redirectTarget.status, 400);
  assert.equal((await redirectTarget.json()).error.code, 5);

  const qrUrl = new URL("https://sgpwapi.sgpwapi.workers.dev/image/qr");
  qrUrl.searchParams.set("v", "x".repeat(2_000));
  qrUrl.searchParams.set("e", "H");
  const qr = await apiRouter.handle(new Request(qrUrl), {}, {});
  assert.equal(qr.status, 400);
  assert.equal((await qr.json()).error.code, 6);

  const png = new Uint8Array(24);
  png.set([137, 80, 78, 71, 13, 10, 26, 10]);
  png.set([73, 72, 68, 82], 12);
  new DataView(png.buffer).setUint32(16, 1);
  new DataView(png.buffer).setUint32(20, 1);
  const image = await apiRouter.handle(
    new Request("https://sgpwapi.sgpwapi.workers.dev/image/metadata", {
      method: "POST",
      headers: { "Content-Type": "image/jpeg" },
      body: png,
    }),
    {},
    {},
  );
  assert.equal(image.status, 400);
  assert.equal((await image.json()).error.code, 7);

  const regex = await apiRouter.handle(
    new Request("https://sgpwapi.sgpwapi.workers.dev/regex/test?p=%28a%2B%29%2B&v=aaa"),
    {},
    {},
  );
  assert.equal(regex.status, 400);
  assert.equal((await regex.json()).error.code, 8);
});

test("uses the DNS-specific error code when its provider fails", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(null, { status: 503 });
  try {
    const response = await apiRouter.handle(
      new Request("https://sgpwapi.sgpwapi.workers.dev/dns?d=example.com"),
      {},
      {},
    );
    assert.equal(response.status, 502);
    assert.equal((await response.json()).error.code, 3);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("generates OpenAPI paths, parameters, request bodies, and responses", async () => {
  const response = await apiRouter.handle(
    new Request("https://sgpwapi.sgpwapi.workers.dev/openapi.json"),
    {},
    {},
  );
  const document = await response.json();
  const randomMin = document.paths["/random"].get.parameters.find(
    (parameter) => parameter.name === "min",
  );
  const jsonFormat = document.paths["/json/format"];
  const redirect = document.paths["/http/redirect"].get;
  const status = document.paths["/http/status"].get;

  assert.equal(document.openapi, "3.1.0");
  assert.ok(document.paths["/document/{endpoint}"]);
  assert.deepEqual(randomMin.schema.anyOf.map(({ type }) => type), [
    "integer",
    "number",
  ]);
  assert.deepEqual(jsonFormat.post.requestBody.content["application/json"].schema.required, [
    "value",
  ]);
  assert.equal(
    Object.hasOwn(jsonFormat.post["x-extra-doc-info"] ?? {}, "requestBody"),
    false,
  );
  assert.deepEqual(
    document.paths["/image/metadata"].post.requestBody.content["image/png"].schema,
    { type: "string", format: "binary" },
  );
  assert.deepEqual(
    Object.keys(document.paths["/echo"].get.responses["200"].content).sort(),
    ["application/json", "text/plain"],
  );
  assert.ok(document.paths["/dns"].get.responses["502"]);
  assert.ok(redirect.responses["302"].headers.Location);
  assert.equal("200" in redirect.responses, false);
  assert.ok(status.responses.default.content["text/plain"]);
  assert.ok(status.responses["400"].content["application/json"]);
  assert.ok(document.paths["/dns"].get.responses["500"]);
  assert.ok(
    document.components.schemas.ApiError.properties.error.properties.code.enum.includes(
      33414,
    ),
  );
});
