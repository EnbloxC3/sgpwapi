import assert from "node:assert/strict";
import test from "node:test";
import { createConfig, lintFromString } from "@redocly/openapi-core";
import { createRouter } from "../src/core/router.js";
import modules from "../src/generated/modules.js";

test("generated OpenAPI document conforms to the OpenAPI 3.1 schema", async () => {
  const router = createRouter(modules);
  const response = await router.handle(
    new Request("https://sgpwapi.sgpwapi.workers.dev/openapi.json"),
    {},
    {},
  );
  assert.equal(response.status, 200);

  const document = await response.json();
  const config = await createConfig({});
  const problems = await lintFromString({
    source: JSON.stringify(document),
    absoluteRef: "openapi.json",
    config,
  });
  const errors = problems.filter(({ severity }) => severity === "error");

  assert.deepEqual(
    errors,
    [],
    `OpenAPI validation errors:\n${errors.map(({ message }) => message).join("\n")}`,
  );
});
