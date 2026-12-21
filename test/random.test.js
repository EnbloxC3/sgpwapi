import assert from "node:assert/strict";
import test from "node:test";
import {
  randomBytes,
  randomFloat,
  randomFromAlphabet,
  randomIndex,
  randomInt,
} from "../src/core/random.js";

test("randomInt returns inclusive integer bounds", () => {
  assert.equal(randomInt(7, 7), 7);
  assert.equal(
    randomInt(Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER),
    Number.MAX_SAFE_INTEGER,
  );

  for (let attempt = 0; attempt < 100; attempt += 1) {
    const value = randomInt(-3, 5);
    assert.ok(Number.isInteger(value));
    assert.ok(value >= -3 && value <= 5);
  }
});

test("randomInt rejects fractional, reversed, unsafe, and oversized bounds", () => {
  assert.throws(() => randomInt(0.5, 2.5), RangeError);
  assert.throws(() => randomInt(2, 1), RangeError);
  assert.throws(
    () => randomInt(Number.MAX_SAFE_INTEGER + 1, Number.MAX_SAFE_INTEGER + 1),
    RangeError,
  );
  assert.throws(() => randomInt(0, 0x1_0000_0000), RangeError);
});

test("randomIndex always returns an index within the collection", () => {
  assert.equal(randomIndex(1), 0);

  for (let attempt = 0; attempt < 100; attempt += 1) {
    const index = randomIndex(4);
    assert.ok(Number.isInteger(index));
    assert.ok(index >= 0 && index < 4);
  }

  assert.throws(() => randomIndex(0), RangeError);
  assert.throws(() => randomIndex(1.5), RangeError);
});

test("randomFloat returns values within the requested half-open range", () => {
  assert.equal(randomFloat(2.5, 2.5), 2.5);

  for (let attempt = 0; attempt < 100; attempt += 1) {
    const value = randomFloat(-2, 3);
    assert.ok(Number.isFinite(value));
    assert.ok(value >= -2 && value < 3);
  }
});

test("randomBytes supports requests larger than one Web Crypto call", () => {
  assert.equal(randomBytes(0).length, 0);
  assert.equal(randomBytes(65_537).length, 65_537);
});

test("randomFromAlphabet uses only the supplied characters", () => {
  const value = randomFromAlphabet(100, "abc");
  assert.equal(value.length, 100);
  assert.match(value, /^[abc]+$/);
  assert.equal(randomFromAlphabet(0, "abc"), "");
  assert.throws(() => randomFromAlphabet(1, "a"), RangeError);
});
