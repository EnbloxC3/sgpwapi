import { jsonResponse } from "@/core/response.js";
import { randomInt } from "@/core/random.js";

export default {
  name: "random-color",
  description: "Generates a random color in HEX, RGB, or HSL format.",
  version: "1.0.0",
  method: "GET",
  path: "/random/color",
  pathArgs: {},
  queryParams: {
    f: {
      requiredTypes: ["Enum"],
      values: ["hex", "rgb", "hsl"],
      default: "hex",
      description: "Output format",
    },
  },
  headers: {},
  extraDocInfo: {},

  async handler({ args }) {
    const rgb = [randomInt(0, 255), randomInt(0, 255), randomInt(0, 255)];
    if (args.query.f === "rgb")
      return jsonResponse({ value: `rgb(${rgb.join(", ")})` });
    if (args.query.f === "hsl") {
      const [r, g, b] = rgb.map((channel) => channel / 255);
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const delta = max - min;
      const light = (max + min) / 2;
      let hue = 0;
      let saturation = 0;
      if (delta) {
        saturation = delta / (1 - Math.abs(2 * light - 1));
        hue =
          max === r
            ? ((g - b) / delta) % 6
            : max === g
              ? (b - r) / delta + 2
              : (r - g) / delta + 4;
        hue = (((hue * 60) % 360) + 360) % 360;
      }
      return jsonResponse({
        value: `hsl(${Math.round(hue)}, ${Math.round(saturation * 100)}%, ${Math.round(light * 100)}%)`,
      });
    }
    return jsonResponse({
      value: `#${rgb.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`,
    });
  },
};
