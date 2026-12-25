import { errorResponse } from "@/core/response.js";
import { escapeXml, parseHexColor, renderTextPng } from "@/core/image.js";

function icoFromPng(png, size) {
  const header = new Uint8Array(22);
  const view = new DataView(header.buffer);
  view.setUint16(2, 1, true);
  view.setUint16(4, 1, true);
  header[6] = size === 256 ? 0 : size;
  header[7] = size === 256 ? 0 : size;
  view.setUint16(10, 1, true);
  view.setUint16(12, 32, true);
  view.setUint32(14, png.length, true);
  view.setUint32(18, header.length, true);
  const output = new Uint8Array(header.length + png.length);
  output.set(header);
  output.set(png, header.length);
  return output;
}

export default {
  name: "favicon",
  description: "Generates an SVG, PNG, or ICO favicon.",
  version: "1.0.0",
  method: "GET",
  path: "/favicon",
  pathArgs: {},
  queryParams: {
    t: {
      requiredTypes: ["String"],
      default: "F",
      description: "Displayed text or initial",
    },
    b: {
      requiredTypes: ["String"],
      default: "3367d6",
      description: "Background HEX color",
    },
    c: {
      requiredTypes: ["String"],
      default: "ffffff",
      description: "Foreground HEX color",
    },
    s: { requiredTypes: ["Integer"], default: 64, description: "Image size" },
    f: {
      requiredTypes: ["Enum"],
      values: ["svg", "png", "ico"],
      default: "svg",
      description: "Image format",
    },
  },
  headers: {},
  extraDocInfo: {
    responseContentType:
      "image/svg+xml, image/png, or image/x-icon (format parameter)",
    limits: { maximumSize: 256 },
  },

  async handler({ args }) {
    const { t, b, c, s, f } = args.query;
    const background = parseHexColor(b);
    const foreground = parseHexColor(c);
    if (s < 16 || s > 256)
      return errorResponse("size must be between 16 and 256 pixels", 1, 400);
    if (!background || !foreground)
      return errorResponse(
        "background and color must be valid HEX colors",
        1,
        400,
      );
    const text = [...t].slice(0, 8).join("");
    let body;
    if (f === "svg") {
      body = `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}"><rect width="100%" height="100%" rx="${Math.floor(s / 8)}" fill="#${b.replace(/^#/, "")}"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#${c.replace(/^#/, "")}" font-family="sans-serif" font-size="${Math.floor(s * 0.55)}">${escapeXml(text)}</text></svg>`;
    } else {
      const png = await renderTextPng(s, s, background, foreground, text);
      body = f === "ico" ? icoFromPng(png, s) : png;
    }
    return new Response(body, {
      headers: {
        "Content-Type":
          f === "svg"
            ? "image/svg+xml; charset=utf-8"
            : f === "ico"
              ? "image/x-icon"
              : "image/png",
      },
    });
  },
};
