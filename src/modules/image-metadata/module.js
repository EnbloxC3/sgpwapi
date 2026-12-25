import { readRequestBody } from "@/core/request.js";
import { errorResponse, jsonResponse } from "@/core/response.js";
import { POSSIBLE_ERRORS } from "@/core/api-info.js";
import { CONFIG } from "@/core/config.js";

const JPEG_START_OF_FRAME = new Set([
  0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
]);
const MAX_FILE_SIZE = CONFIG.limits.imageUploadBytes;

function parsePng(bytes) {
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (
    !signature.every((byte, index) => bytes[index] === byte) ||
    bytes.length < 24 ||
    new TextDecoder().decode(bytes.subarray(12, 16)) !== "IHDR"
  )
    return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return {
    format: "png",
    width: view.getUint32(16),
    height: view.getUint32(20),
    colorSpace: bytes[25] === 0 ? "grayscale" : "RGB",
    metadata: { bitDepth: bytes[24], colorType: bytes[25] },
  };
}

function parseJpeg(bytes) {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let offset = 2;
  let hasExif = false;
  while (offset + 3 < bytes.length) {
    if (bytes[offset] !== 0xff) return null;
    while (bytes[offset] === 0xff) offset += 1;
    const marker = bytes[offset++];
    if (marker === 0xd9 || marker === 0xda) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 1 >= bytes.length) return null;
    const segmentLength = (bytes[offset] << 8) | bytes[offset + 1];
    if (segmentLength < 2 || offset + segmentLength > bytes.length) return null;
    if (
      marker === 0xe1 &&
      new TextDecoder().decode(bytes.subarray(offset + 2, offset + 8)) ===
        "Exif\0\0"
    )
      hasExif = true;
    if (JPEG_START_OF_FRAME.has(marker) && segmentLength >= 7) {
      const height = (bytes[offset + 3] << 8) | bytes[offset + 4];
      const width = (bytes[offset + 5] << 8) | bytes[offset + 6];
      return {
        format: "jpeg",
        width,
        height,
        ...(hasExif ? { metadata: { exif: true } } : {}),
      };
    }
    offset += segmentLength;
  }
  return null;
}

function parseWebp(bytes) {
  if (
    new TextDecoder().decode(bytes.subarray(0, 4)) !== "RIFF" ||
    new TextDecoder().decode(bytes.subarray(8, 12)) !== "WEBP"
  )
    return null;
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const chunk = new TextDecoder().decode(bytes.subarray(offset, offset + 4));
    const length = new DataView(
      bytes.buffer,
      bytes.byteOffset + offset + 4,
      4,
    ).getUint32(0, true);
    const data = offset + 8;
    if (data + length > bytes.length) return null;
    if (chunk === "VP8X" && length >= 10) {
      const width =
        1 + bytes[data + 4] + (bytes[data + 5] << 8) + (bytes[data + 6] << 16);
      const height =
        1 + bytes[data + 7] + (bytes[data + 8] << 8) + (bytes[data + 9] << 16);
      return { format: "webp", width, height };
    }
    if (chunk === "VP8L" && length >= 5 && bytes[data] === 0x2f) {
      const width = 1 + bytes[data + 1] + ((bytes[data + 2] & 0x3f) << 8);
      const height =
        1 +
        (bytes[data + 2] >> 6) +
        (bytes[data + 3] << 2) +
        ((bytes[data + 4] & 0x0f) << 10);
      return { format: "webp", width, height };
    }
    if (
      chunk === "VP8 " &&
      length >= 10 &&
      bytes[data + 3] === 0x9d &&
      bytes[data + 4] === 0x01 &&
      bytes[data + 5] === 0x2a
    ) {
      const width = (bytes[data + 6] | (bytes[data + 7] << 8)) & 0x3fff;
      const height = (bytes[data + 8] | (bytes[data + 9] << 8)) & 0x3fff;
      return { format: "webp", width, height };
    }
    offset = data + length + (length % 2);
  }
  return null;
}

export default {
  name: "image-metadata",
  description:
    "Reads image dimensions and basic metadata from a bounded image upload.",
  version: "1.0.0",
  method: "POST",
  path: "/image/metadata",
  pathArgs: {},
  queryParams: {},
  headers: {
    "Content-Type": {
      required: true,
      description: "image/jpeg, image/png, or image/webp",
    },
  },
  extraDocInfo: {
    maximumFileSize: MAX_FILE_SIZE,
    supportedFormats: ["jpeg", "png", "webp"],
    responseFields: [
      "format",
      "width",
      "height",
      "fileSize",
      "colorSpace (when available)",
      "metadata (when available)",
    ],
  },
  requestBody: {
    content: {
      "image/jpeg": { schema: { type: "string", format: "binary" } },
      "image/png": { schema: { type: "string", format: "binary" } },
      "image/webp": { schema: { type: "string", format: "binary" } },
    },
  },
  possibleErrors: [
    POSSIBLE_ERRORS.invalidRequest,
    POSSIBLE_ERRORS.requestBodyTooLarge,
    POSSIBLE_ERRORS.unsupportedMediaType,
    POSSIBLE_ERRORS.imageContentTypeMismatch,
  ],

  async handler({ request }) {
    const contentType = request.headers
      .get("Content-Type")
      ?.split(";")[0]
      .toLowerCase();
    if (!["image/jpeg", "image/png", "image/webp"].includes(contentType)) {
      return errorResponse(
        "Content-Type must be image/jpeg, image/png, or image/webp",
        1,
        415,
      );
    }
    const body = await readRequestBody(request, MAX_FILE_SIZE);
    if (body.error) return body.error;
    const image =
      parsePng(body.bytes) ?? parseJpeg(body.bytes) ?? parseWebp(body.bytes);
    if (!image || image.width < 1 || image.height < 1)
      return errorResponse(
        "Uploaded data is not a supported valid image",
        1,
        400,
      );
    const expectedFormat = {
      "image/jpeg": "jpeg",
      "image/png": "png",
      "image/webp": "webp",
    }[contentType];
    if (image.format !== expectedFormat)
      return errorResponse(
        "Uploaded image does not match Content-Type",
        7,
        400,
      );
    return jsonResponse({ ...image, fileSize: body.bytes.length });
  },
};
