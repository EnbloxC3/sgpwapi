import assert from "node:assert/strict";
import test from "node:test";
import path from "node:path";
import { validateModuleName } from "../scripts/discover-modules.mjs";

test("accepts a module name matching its folder", () => {
  assert.doesNotThrow(() =>
    validateModuleName(
      path.join("src", "modules", "my-endpoint", "module.js"),
      { name: "my-endpoint" },
    ),
  );
});

test("rejects a module name that differs from its folder", () => {
  assert.throws(
    () =>
      validateModuleName(
        path.join("src", "modules", "my-endpoint", "module.js"),
        { name: "another-endpoint" },
      ),
    /Module folder "my-endpoint" must match its exported name "another-endpoint"/,
  );
});

test("rejects modules without a non-empty exported name", () => {
  assert.throws(
    () =>
      validateModuleName(
        path.join("src", "modules", "my-endpoint", "module.js"),
        {},
      ),
    /must default-export an object with a non-empty name/,
  );
});
