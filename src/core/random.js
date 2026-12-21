export function randomFloat(min = 0, max = 1) {
  const values = new Uint32Array(2);
  crypto.getRandomValues(values);
  const unit = ((values[0] >>> 5) * 67_108_864 + (values[1] >>> 6)) / 9_007_199_254_740_992;
  return min + unit * (max - min);
}

export function randomInt(min, max) {
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min > max) {
    throw new RangeError("Integer bounds must be ordered safe integers.");
  }

  const range = max - min + 1;
  if (!Number.isSafeInteger(range) || range < 1 || range > 0x1_0000_0000) {
    throw new RangeError("Integer range must contain between 1 and 2^32 values.");
  }

  const limit = Math.floor(0x1_0000_0000 / range) * range;
  const value = new Uint32Array(1);
  do {
    crypto.getRandomValues(value);
  } while (value[0] >= limit);

  return min + (value[0] % range);
}

export function randomIndex(length) {
  if (!Number.isInteger(length) || length < 1 || length > 0x1_0000_0000) {
    throw new RangeError("Collection length is outside the supported range.");
  }
  return randomInt(0, length - 1);
}

export function randomBytes(length) {
  const bytes = new Uint8Array(length);
  for (let offset = 0; offset < length; offset += 65_536) {
    crypto.getRandomValues(bytes.subarray(offset, Math.min(offset + 65_536, length)));
  }
  return bytes;
}

export function randomFromAlphabet(length, alphabet) {
  const characters = [...alphabet];
  if (characters.length < 2) {
    throw new RangeError("The character alphabet must contain at least two characters.");
  }
  return Array.from({ length }, () => characters[randomIndex(characters.length)]).join("");
}
