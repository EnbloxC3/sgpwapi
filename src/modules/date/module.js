import { jsonResponse, errorResponse } from "@/core/response.js";

const queryParams = {
  f: {
    requiredTypes: ["Enum"],
    values: ["iso", "date", "time", "unix"],
    default: "iso",
    description: "Output format",
  },
  t: {
    requiredTypes: ["String"],
    default: "UTC",
    description: "IANA timezone identifier",
  },
  u: {
    requiredTypes: ["Bool"],
    default: false,
    description: "Force UTC output",
  },
};

function dateParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
    timeZoneName: "longOffset",
  }).formatToParts(date);
  return Object.fromEntries(parts.map(({ type, value }) => [type, value]));
}

export default {
  name: "date",
  description:
    "Returns the current date and time in the selected format and timezone.",
  version: "1.0.0",
  method: "GET",
  path: "/date",
  pathArgs: {},
  queryParams,
  headers: {},
  extraDocInfo: { response: "JSON object containing value and format." },

  async handler({ args }) {
    const { f, t, u } = args.query;
    const timeZone = u ? "UTC" : t;
    const now = new Date();
    if (f === "unix") {
      return jsonResponse({
        value: Math.floor(now.getTime() / 1000),
        format: f,
      });
    }

    try {
      const parts = dateParts(now, timeZone);
      const date = `${parts.year}-${parts.month}-${parts.day}`;
      const time = `${parts.hour}:${parts.minute}:${parts.second}`;
      const value =
        f === "date"
          ? date
          : f === "time"
            ? time
            : `${date}T${time}${parts.timeZoneName === "GMT" ? "+00:00" : parts.timeZoneName.replace("GMT", "")}`;
      return jsonResponse({ value, format: f, timeZone });
    } catch (error) {
      if (error instanceof RangeError) {
        return errorResponse(`Invalid timezone "${timeZone}"`, 1, 400);
      }
      throw error;
    }
  },
};
