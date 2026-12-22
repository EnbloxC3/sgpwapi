import qrcode from "qrcode-generator";
import { errorResponse } from "../../core/response.js";
import { encodeRgbaPng, parseHexColor } from "../../core/image.js";
import { POSSIBLE_ERRORS } from "../../core/api-info.js";

const LEVELS = ["L", "M", "Q", "H"];

function svgFromQr(qr, size, foreground, background) {
  const count = qr.getModuleCount();
  const extent = count + 8;
  const paths = [];
  for (let row = 0; row < count; row += 1) {
    for (let column = 0; column < count; column += 1) {
      if (qr.isDark(row, column))
        paths.push(`M${column + 4} ${row + 4}h1v1h-1z`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${extent} ${extent}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="${background}"/><path d="${paths.join("")}" fill="${foreground}"/></svg>`;
}

async function pngFromQr(qr, size, foreground, background) {
  const count = qr.getModuleCount();
  const extent = count + 8;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    const row = Math.floor((y * extent) / size) - 4;
    for (let x = 0; x < size; x += 1) {
      const column = Math.floor((x * extent) / size) - 4;
      const dark =
        row >= 0 &&
        row < count &&
        column >= 0 &&
        column < count &&
        qr.isDark(row, column);
      const offset = (y * size + x) * 4;
      const color = dark ? foreground : background;
      pixels[offset] = color[0];
      pixels[offset + 1] = color[1];
      pixels[offset + 2] = color[2];
      pixels[offset + 3] = 255;
    }
  }
  return encodeRgbaPng(size, size, pixels);
}

export default {
  name: "image-qr",
  description:
    "Generates a QR code as SVG or PNG locally without sending its content to an external service.",
  version: "1.0.0",
  method: "GET",
  path: "/image/qr",
  pathArgs: {},
  queryParams: {
    v: {
      required: true,
      requiredTypes: ["String"],
      description: "QR code content",
    },
    s: { requiredTypes: ["Integer"], default: 256, description: "Image size" },
    f: {
      requiredTypes: ["Enum"],
      values: ["svg", "png"],
      default: "svg",
      description: "Output format",
    },
    e: {
      requiredTypes: ["Enum"],
      values: LEVELS,
      default: "M",
      description: "Error correction level",
    },
    cf: {
      requiredTypes: ["String"],
      default: "#000000",
      description: "Foreground color",
    },
    cb: {
      requiredTypes: ["String"],
      default: "#FFFFFF",
      description: "Background color",
    },
  },
  headers: {},
  possibleErrors: [
    POSSIBLE_ERRORS.invalidRequest,
    POSSIBLE_ERRORS.qrContentUnencodable,
  ],
  extraDocInfo: {
    responseContentType:
      "image/svg+xml; charset=utf-8 or image/png (format parameter)",
    dependency: "qrcode-generator (bundled locally; no external service)",
  },

  async handler({ args }) {
    const { v, s, f, e, cf, cb } = args.query;
    if (v.length > 2_000)
      return errorResponse(
        "QR content must be at most 2,000 characters",
        1,
        400,
      );
    if (s < 32 || s > 1024)
      return errorResponse("size must be between 32 and 1024 pixels", 1, 400);
    const foreground = parseHexColor(cf);
    const background = parseHexColor(cb);
    if (!foreground || !background)
      return errorResponse(
        "foreground and background must be valid HEX colors",
        1,
        400,
      );
    try {
      const qr = qrcode(0, e);
      qr.addData(v);
      qr.make();
      const foregroundHex = `#${cf.replace(/^#/, "")}`;
      const backgroundHex = `#${cb.replace(/^#/, "")}`;
      const body =
        f === "svg"
          ? svgFromQr(qr, s, foregroundHex, backgroundHex)
          : await pngFromQr(qr, s, foreground, background);
      return new Response(body, {
        headers: {
          "Content-Type":
            f === "svg" ? "image/svg+xml; charset=utf-8" : "image/png",
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (/overflow|too large|code length/i.test(message)) {
        return errorResponse("QR content is too large to encode", 6, 400);
      }
      throw error;
    }
  },
};
