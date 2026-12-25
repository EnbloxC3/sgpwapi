import { errorResponse } from "@/core/response.js";
import { encodeRgbaPng, imageInputError, parseHexColor } from "@/core/image.js";

function imageResponse(body, format) {
  return new Response(body, {
    headers: {
      "Content-Type":
        format === "svg" ? "image/svg+xml; charset=utf-8" : "image/png",
    },
  });
}

export default {
  name: "image-color",
  description: "Generates an SVG or PNG solid-color image.",
  version: "1.0.0",
  method: "GET",
  path: "/image/color",
  pathArgs: {},
  queryParams: {
    c: { required: true, requiredTypes: ["String"], description: "HEX color" },
    w: { requiredTypes: ["Integer"], default: 300, description: "Image width" },
    h: {
      requiredTypes: ["Integer"],
      default: 200,
      description: "Image height",
    },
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
    const { c, w, h, f } = args.query;
    const dimensionsError = imageInputError(w, h);
    const color = parseHexColor(c);
    if (dimensionsError) return errorResponse(dimensionsError, 1, 400);
    if (!color) return errorResponse("color must be a valid HEX color", 1, 400);
    if (f === "svg") {
      return imageResponse(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#${c.replace(/^#/, "")}"/></svg>`,
        f,
      );
    }

    const pixels = new Uint8Array(w * h * 4);
    for (let index = 0; index < pixels.length; index += 4) {
      pixels[index] = color[0];
      pixels[index + 1] = color[1];
      pixels[index + 2] = color[2];
      pixels[index + 3] = 255;
    }
    return imageResponse(await encodeRgbaPng(w, h, pixels), f);
  },
};
