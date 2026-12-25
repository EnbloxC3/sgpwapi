import { errorResponse, jsonResponse } from "@/core/response.js";

function parseColor(value, format) {
  if (format === "hex") {
    const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
    if (!match) return null;
    let hex = match[1];
    if (hex.length === 3)
      hex = [...hex].map((character) => character + character).join("");
    return [0, 2, 4].map((index) => parseInt(hex.slice(index, index + 2), 16));
  }
  const match = /^(?:rgb|hsl)\(\s*([^)]*)\s*\)$/i.exec(value);
  if (!match) return null;
  const parts = match[1].split(/\s*,\s*/);
  if (parts.length !== 3) return null;
  if (format === "rgb") {
    const rgb = parts.map(Number);
    return rgb.every(
      (channel) => Number.isInteger(channel) && channel >= 0 && channel <= 255,
    )
      ? rgb
      : null;
  }
  const hue = Number(parts[0]);
  const saturation = Number(parts[1].replace(/%$/, ""));
  const lightness = Number(parts[2].replace(/%$/, ""));
  if (
    !Number.isFinite(hue) ||
    !parts[1].endsWith("%") ||
    !parts[2].endsWith("%") ||
    saturation < 0 ||
    saturation > 100 ||
    lightness < 0 ||
    lightness > 100
  )
    return null;
  const h = (((hue % 360) + 360) % 360) / 360;
  const s = saturation / 100;
  const l = lightness / 100;
  const chroma = (1 - Math.abs(2 * l - 1)) * s;
  const x = chroma * (1 - Math.abs(((h * 6) % 2) - 1));
  const m = l - chroma / 2;
  const channels =
    h < 1 / 6
      ? [chroma, x, 0]
      : h < 2 / 6
        ? [x, chroma, 0]
        : h < 3 / 6
          ? [0, chroma, x]
          : h < 4 / 6
            ? [0, x, chroma]
            : h < 5 / 6
              ? [x, 0, chroma]
              : [chroma, 0, x];
  return channels.map((channel) => Math.round((channel + m) * 255));
}

function toHsl([red, green, blue]) {
  const [r, g, b] = [red, green, blue].map((channel) => channel / 255);
  const maximum = Math.max(r, g, b);
  const minimum = Math.min(r, g, b);
  const delta = maximum - minimum;
  const lightness = (maximum + minimum) / 2;
  let hue = 0;
  let saturation = 0;
  if (delta !== 0) {
    saturation = delta / (1 - Math.abs(2 * lightness - 1));
    if (maximum === r) hue = ((g - b) / delta) % 6;
    else if (maximum === g) hue = (b - r) / delta + 2;
    else hue = (r - g) / delta + 4;
    hue *= 60;
  }
  return [
    Math.round((hue + 360) % 360),
    Math.round(saturation * 100),
    Math.round(lightness * 100),
  ];
}

export default {
  name: "color-convert",
  description: "Converts a color between HEX, RGB, and HSL representations.",
  version: "1.0.0",
  method: "GET",
  path: "/color/convert",
  pathArgs: {},
  queryParams: {
    v: {
      required: true,
      requiredTypes: ["String"],
      description: "Input color",
    },
    f: {
      requiredTypes: ["Enum"],
      values: ["hex", "rgb", "hsl"],
      default: "hex",
      description: "Source format",
    },
    t: {
      requiredTypes: ["Enum"],
      values: ["hex", "rgb", "hsl"],
      default: "rgb",
      description: "Target format",
    },
  },
  headers: {},
  extraDocInfo: {},

  async handler({ args }) {
    const { v, f, t } = args.query;
    const rgb = parseColor(v, f);
    if (!rgb) return errorResponse(`Invalid ${f.toUpperCase()} color`, 1, 400);
    let value;
    if (t === "hex")
      value = `#${rgb.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
    else if (t === "rgb") value = `rgb(${rgb.join(", ")})`;
    else {
      const [hue, saturation, lightness] = toHsl(rgb);
      value = `hsl(${hue}, ${saturation}%, ${lightness}%)`;
    }
    return jsonResponse({ value, from: f, to: t });
  },
};
