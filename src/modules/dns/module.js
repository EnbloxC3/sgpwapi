import { errorResponse, jsonResponse } from "@/core/response.js";
import { POSSIBLE_ERRORS } from "@/core/api-info.js";

const RECORD_TYPES = ["A", "AAAA", "CNAME", "MX", "TXT", "NS", "CAA"];

export default {
  name: "dns",
  description: "Queries public DNS records through Cloudflare DNS-over-HTTPS.",
  version: "1.0.0",
  method: "GET",
  path: "/dns",
  pathArgs: {},
  queryParams: {
    d: {
      required: true,
      requiredTypes: ["String"],
      description: "Domain name",
    },
    t: {
      requiredTypes: ["Enum"],
      values: RECORD_TYPES,
      default: "A",
      description: "DNS record type",
    },
  },
  headers: {},
  extraDocInfo: {
    provider:
      "Cloudflare DNS-over-HTTPS (cloudflare-dns.com); query name is sent to this provider.",
  },
  possibleErrors: [
    POSSIBLE_ERRORS.invalidRequest,
    POSSIBLE_ERRORS.dnsProviderUnavailable,
  ],

  async handler({ args }) {
    const { d, t } = args.query;
    const domain = d.toLowerCase().replace(/\.$/, "");
    if (
      domain.length > 253 ||
      !domain.includes(".") ||
      !domain
        .split(".")
        .every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))
    ) {
      return errorResponse("Invalid DNS domain name", 1, 400);
    }

    const dnsUrl = new URL("https://cloudflare-dns.com/dns-query");
    dnsUrl.searchParams.set("name", domain);
    dnsUrl.searchParams.set("type", t);
    let response;
    try {
      response = await fetch(dnsUrl, {
        headers: { Accept: "application/dns-json" },
      });
    } catch (error) {
      if (error instanceof TypeError)
        return errorResponse("DNS provider is unavailable", 3, 502);
      throw error;
    }
    if (!response.ok)
      return errorResponse("DNS provider request failed", 3, 502);
    let result;
    try {
      result = await response.json();
    } catch (error) {
      if (error instanceof SyntaxError)
        return errorResponse(
          "DNS provider returned an invalid response",
          3,
          502,
        );
      throw error;
    }
    return jsonResponse({
      domain,
      type: t,
      status: result.Status,
      answers: (result.Answer ?? []).map(({ name, type, TTL, data }) => ({
        name,
        type,
        ttl: TTL,
        data,
      })),
    });
  },
};
