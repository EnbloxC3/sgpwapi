import { errorResponse } from "@/core/response.js";
import { POSSIBLE_ERRORS } from "@/core/api-info.js";

function isLocalAddress(hostname) {
  const host = hostname
    .toLowerCase()
    .replace(/^\[|\]$/g, "")
    .replace(/\.$/, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return true;
  }

  const octets = host.split(".");
  if (
    octets.length === 4 &&
    octets.every((octet) => /^\d{1,3}$/.test(octet) && Number(octet) <= 255)
  ) {
    const [first, second] = octets.map(Number);
    return (
      first === 0 ||
      first === 10 ||
      first === 127 ||
      (first === 169 && second === 254) ||
      (first === 172 && second >= 16 && second <= 31) ||
      (first === 192 && second === 168) ||
      (first === 100 && second >= 64 && second <= 127) ||
      (first === 198 && (second === 18 || second === 19)) ||
      first >= 224
    );
  }

  return (
    host === "::" ||
    host === "::1" ||
    /^f[cd]/i.test(host) ||
    /^fe[89ab]/i.test(host) ||
    /^::ffff:(?:0*:)?(?:127\.|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/i.test(
      host,
    ) ||
    /^::ffff:(?:7f|0a|c0a8|ac1[0-9a-f]|ac2[0-9a-f]|ac3[01])/i.test(host)
  );
}

export default {
  name: "http-redirect",
  description: "Redirects to a validated HTTP or HTTPS destination.",
  version: "1.0.0",
  method: "GET",
  path: "/http/redirect",
  pathArgs: {},
  queryParams: {
    u: {
      required: true,
      requiredTypes: ["String"],
      description: "Destination URL",
    },
    s: {
      requiredTypes: ["Integer"],
      default: 302,
      description: "Redirect status code",
    },
  },
  headers: {},
  possibleErrors: [
    POSSIBLE_ERRORS.invalidRequest,
    POSSIBLE_ERRORS.illegalRedirectBehavior,
    POSSIBLE_ERRORS.redirectBlocked,
  ],
  extraDocInfo: {
    allowedProtocols: ["https:", "http:"],
    responseContentType: "Redirect response with a Location header",
    destinationValidation:
      "Credentials and local/private network destinations are rejected.",
  },
  successResponses: Object.fromEntries(
    [301, 302, 303, 307, 308].map((status) => [
      String(status),
      {
        description: "Redirects to the validated destination.",
        headers: {
          Location: {
            description: "Redirect destination.",
            schema: { type: "string", format: "uri" },
          },
        },
      },
    ]),
  ),

  async handler({ args }) {
    const { u, s } = args.query;
    if (![301, 302, 303, 307, 308].includes(s)) {
      return errorResponse(
        "status must be one of 301, 302, 303, 307, or 308",
        4,
        400,
      );
    }
    let destination;
    try {
      destination = new URL(u);
    } catch {
      return errorResponse("url must be an absolute HTTP or HTTPS URL", 1, 400);
    }
    if (
      !["http:", "https:"].includes(destination.protocol) ||
      destination.username ||
      destination.password ||
      isLocalAddress(destination.hostname)
    ) {
      return errorResponse(
        "url must be HTTP or HTTPS, contain no credentials, and target a public host",
        5,
        400,
      );
    }
    return Response.redirect(destination.href, s);
  },
};
