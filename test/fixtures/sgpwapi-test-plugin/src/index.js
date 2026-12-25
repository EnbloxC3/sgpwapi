export const modules = [
  {
    name: "test-plugin-hello",
    description: "Returns a greeting from the test plugin.",
    version: "1.0.0",
    method: "GET",
    path: "/plugin-demo",
    pathArgs: {},
    queryParams: {
      n: {
        requiredTypes: ["String"],
        default: "world",
        description: "Name to greet",
      },
    },
    headers: {},
    extraDocInfo: {},

    async handler({ args, pluginConfig }) {
      return Response.json({
        message: `${pluginConfig.greeting ?? "Hello"}, ${args.query.n}!`,
        plugin: "sgpwapi-test-plugin",
      });
    },
  },
];
