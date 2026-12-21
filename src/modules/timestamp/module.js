export default {
  name: "timestamp",
  description: "Returns the current Unix timestamp.",
  version: "1.0.0",
  method: "GET",
  path: "/timestamp",
  pathArgs: {},
  queryParams: {},
  headers: {},
  extraDocInfo: { responseContentType: "text/plain; charset=utf-8" },

  async handler() {
    return new Response(String(Math.floor(Date.now() / 1000)), {
      headers: {
        "Content-Type": "text/plain; charset=utf-8"
      }
    });
  }
};
