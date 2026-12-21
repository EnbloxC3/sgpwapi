export default {
  name: "uuid",
  description: "Generates a UUID.",
  version: "1.0.0",
  method: "GET",
  path: "/uuid",
  pathArgs: {},
  queryParams: {},
  headers: {},
  extraDocInfo: { responseContentType: "text/plain; charset=utf-8" },

  async handler() {
    return new Response(crypto.randomUUID(), {
      headers: {
        "Content-Type": "text/plain; charset=utf-8"
      }
    });
  }
};
