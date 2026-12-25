import { errorResponse } from "@/core/response.js";
import {
  encodeRgbaPng,
  escapeXml,
  imageInputError,
  parseHexColor,
  renderTextPng,
} from "@/core/image.js";

function imageResponse(body, format) {
  return new Response(body, {
    headers: {
      "Content-Type":
        format === "svg" ? "image/svg+xml; charset=utf-8" : "image/png",
    },
  });
}

export default {
  name: "image-placeholder",
  description: "Generates a placeholder SVG or PNG image.",
  version: "1.0.0",
  method: "GET",
  path: "/image/placeholder",
  pathArgs: {},
  queryParams: {
    w: { requiredTypes: ["Integer"], default: 300, description: "Image width" },
    h: {
      requiredTypes: ["Integer"],
      default: 200,
      description: "Image height",
    },
    b: {
      requiredTypes: ["String"],
      default: "cccccc",
      description: "Background HEX color",
    },
    c: {
      requiredTypes: ["String"],
      default: "ffffff",
      description: "Text HEX color",
    },
    t: { requiredTypes: ["String"], description: "Displayed text" },
    f: {
      requiredTypes: ["Enum"],
      values: ["svg", "png"],
      default: "svg",
      description: "Image format",
    },
  },
  headers: {},
  extraDocInfo: {
    responseContentType:
      "image/svg+xml; charset=utf-8 or image/png (format parameter)",
    limits: { maximumPixels: 1_000_000 },
  },

  async handler({ args }) {
    const { w, h, b, c, t, f } = args.query;
    const dimensionsError = imageInputError(w, h);
    const background = parseHexColor(b);
    const foreground = parseHexColor(c);
    if (dimensionsError) return errorResponse(dimensionsError, 1, 400);
    if (!background || !foreground)
      return errorResponse(
        "background and color must be valid HEX colors",
        1,
        400,
      );
    const text = t ?? `${w} x ${h}`;

    if (f === "png")
      return imageResponse(
        await renderTextPng(w, h, background, foreground, text),
        f,
      );
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="#${b.replace(/^#/, "")}"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#${c.replace(/^#/, "")}" font-family="sans-serif" font-size="${Math.max(12, Math.floor(Math.min(w, h) / 10))}">${escapeXml(text)}</text></svg>`;
    return imageResponse(svg, f);
  },
};
