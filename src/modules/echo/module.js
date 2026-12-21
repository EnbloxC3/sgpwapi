export default {
  name: "echo",
  description: "Returns the provided text.",
  version: "1.0.0",
  method: "GET",
  path: "/echo",
  pathArgs: {},
  queryParams: {
    a: {
      requiredTypes: ["String"],
      default: "",
      description: "Text to return",
    },
  },
  headers: {},
  extraDocInfo: {
    responseContentType: "text/plain; charset=utf-8",
  },

  async handler({ args }) {
    return new Response(args.query.a, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
      },
    });
  },
};
