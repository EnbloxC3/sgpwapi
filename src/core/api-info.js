import manifest from "../../package.json" with { type: "json" };

export const API_VERSION = manifest.version;
export const API_PROPERTIES = {
  name: manifest.name,
  description: manifest.description,
  version: manifest.version,
  provider: "sgpwapi",
};

export const ERROR_TYPES = [
  {
    code: 0,
    name: "No Error",
    description:
      "Indicates a successful operation; this code should not appear in an error response.",
  },
  {
    code: 1,
    name: "Invalid Type",
    description:
      "A request field is malformed or outside the endpoint's accepted constraints.",
  },
  {
    code: 2,
    name: "Content Not Found",
    description: "The requested endpoint or API resource does not exist.",
  },
  {
    code: 3,
    name: "DNS Lookup Failed",
    description:
      "The DNS lookup could not be completed because the DNS provider failed or returned an invalid response.",
  },
  {
    code: 4,
    name: "Illegal Redirect Behavior",
    description:
      "The requested redirect status is not supported by this endpoint.",
  },
  {
    code: 5,
    name: "Redirect Blocked",
    description:
      "The redirect target was rejected because it uses a disallowed scheme, credentials, or a local or private network address.",
  },
  {
    code: 6,
    name: "QR Content Unencodable",
    description:
      "The supplied value exceeds the QR encoder's capacity for the selected error-correction level.",
  },
  {
    code: 7,
    name: "Image Content Type Mismatch",
    description:
      "The detected image format does not match the request's declared Content-Type header.",
  },
  {
    code: 8,
    name: "Regex Pattern Restricted",
    description:
      "The regular expression was rejected by this endpoint's safety limits, such as its quantified-group restrictions.",
  },
  {
    code: 9,
    name: "Missing Required Field",
    description: "A required field is missing from the request.",
  },
  {
    code: 33414,
    name: "Unknown Internal Error",
    description:
      "An unexpected server-side failure prevented the request from being completed.",
  },
];

export const PARAMETER_TYPES = [
  { name: "String", description: "A text value." },
  { name: "Integer", description: "A whole number." },
  { name: "Float", description: "A finite decimal number." },
  {
    name: "Bool",
    description: "A boolean; accepts true, false, 1, or 0, and bare queries.",
  },
  { name: "Object", description: "A JSON object." },
  {
    name: "Array",
    description:
      "A list of strings separated by ASCII Unit Separator (0x1F; URL-encoded as %1F).",
  },
  {
    name: "Enum",
    description: "One of the values explicitly allowed by the endpoint.",
  },
  { name: "Any", description: "Any text input." },
];

export const ARRAY_SEPARATOR = "\u001f";

export const POSSIBLE_ERRORS = Object.freeze({
  invalidRequest: Object.freeze({
    code: 1,
    httpStatus: 400,
    description: "Invalid request input.",
  }),
  contentNotFound: Object.freeze({
    code: 2,
    httpStatus: 404,
    description: "Requested content was not found.",
  }),
  requestBodyTooLarge: Object.freeze({
    code: 1,
    httpStatus: 413,
    description: "Request body exceeds the allowed size.",
  }),
  unsupportedMediaType: Object.freeze({
    code: 1,
    httpStatus: 415,
    description: "Unsupported request content type.",
  }),
  dnsProviderUnavailable: Object.freeze({
    code: 3,
    httpStatus: 502,
    description: "DNS provider is unavailable.",
  }),
  illegalRedirectBehavior: Object.freeze({
    code: 4,
    httpStatus: 400,
    description:
      "The requested redirect status is not supported by this endpoint.",
  }),
  redirectBlocked: Object.freeze({
    code: 5,
    httpStatus: 400,
    description:
      "The redirect target is not allowed by this endpoint's destination safety rules.",
  }),
  qrContentUnencodable: Object.freeze({
    code: 6,
    httpStatus: 400,
    description:
      "The supplied value exceeds the QR encoder's capacity for the selected error-correction level.",
  }),
  imageContentTypeMismatch: Object.freeze({
    code: 7,
    httpStatus: 400,
    description:
      "The detected image format does not match the request's declared Content-Type header.",
  }),
  regexPatternRestricted: Object.freeze({
    code: 8,
    httpStatus: 400,
    description:
      "The regular expression was rejected by this endpoint's safety limits.",
  }),
  missingRequiredField: Object.freeze({
    code: 9,
    httpStatus: 400,
    description: "Missing required input.",
  }),
  internalError: Object.freeze({
    code: 33414,
    httpStatus: 500,
    description:
      "An unexpected server-side failure prevented the request from being completed.",
  }),
});
