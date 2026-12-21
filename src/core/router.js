import { corsPreflightResponse, errorResponse, withCors } from "./response.js";
import { validateArguments } from "./validation.js";
import { POSSIBLE_ERRORS } from "./api-info.js";
import { getModuleMetadata } from "./documentation.js";

const SUPPORTED_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);

export function createRouter(modules) {
  const staticRoutes = new Map();
  const dynamicRoutes = [];
  const routeSignatures = new Set();
  const routeDefinitions = [];
  const names = new Set();

  for (const module of modules) {
    if (!module || typeof module !== "object") {
      throw new TypeError("Each API module must be an object.");
    }

    if (typeof module.name !== "string" || module.name.length === 0) {
      throw new TypeError("Each API module must have a non-empty name.");
    }
    if (names.has(module.name)) {
      throw new Error(`Duplicate API module name: "${module.name}".`);
    }
    names.add(module.name);

    registerRoute(module, module.method, module.path, module.handler);
  }

  return {
    getModules() {
      return [...modules];
    },

    getRoutes() {
      return routeDefinitions.map(({ module, method, path }) => ({
        ...getModuleMetadata(module),
        responseContentType: module.responseContentType
          ?? module.extraDocInfo?.responseContentType
          ?? "application/json; charset=utf-8",
        method,
        path
      }));
    },

    async handle(request, env, ctx) {
      try {
        if (request.method.toUpperCase() === "OPTIONS") {
          return corsPreflightResponse(request);
        }

        const url = new URL(request.url);
        const method = request.method.toUpperCase();
        const routeKey = `${method} ${url.pathname}`;
        let matchedRoute = staticRoutes.get(routeKey);

        if (!matchedRoute) {
          for (const route of dynamicRoutes) {
            if (route.method !== method) continue;
            const pathnameParts = url.pathname.split("/");
            if (pathnameParts.length !== route.parts.length) continue;

            const params = {};
            let matches = true;
            for (let index = 0; index < route.parts.length; index += 1) {
              const routePart = route.parts[index];
              const pathnamePart = pathnameParts[index];
              if (routePart.startsWith(":")) {
                try {
                  params[routePart.slice(1)] = decodeURIComponent(pathnamePart);
                } catch {
                  matches = false;
                  break;
                }
              } else if (routePart !== pathnamePart) {
                matches = false;
                break;
              }
            }
            if (matches) {
              matchedRoute = { ...route, params };
              break;
            }
          }
        }

        if (!matchedRoute) {
          return withCors(errorResponse("Unknown endpoint", 2, 404));
        }

        const validation = validateArguments(
          matchedRoute.module,
          matchedRoute.params ?? {},
          url,
          request
        );
        if (validation.error) {
          return withCors(validation.error);
        }

        const response = await matchedRoute.handler({
          request,
          url,
          env,
          ctx,
          params: matchedRoute.params ?? {},
          args: validation.args,
          requestBodySchema: matchedRoute.module.extraDocInfo?.requestBody?.schema,
          pluginConfig: matchedRoute.module.pluginConfig ?? {},
          router: this
        });
        return withCors(response);
      } catch (error) {
        console.error("Unhandled API error:", error);
        return withCors(errorResponse(
          "An unexpected internal error occurred.",
          POSSIBLE_ERRORS.internalError.code,
          POSSIBLE_ERRORS.internalError.httpStatus
        ));
      }
    }
  };

  function registerRoute(module, method, path, handler) {
    const normalizedMethod = typeof method === "string" ? method.toUpperCase() : "";
    if (!SUPPORTED_METHODS.has(normalizedMethod)) {
      throw new Error(`Unsupported HTTP method "${method}" in module "${module.name}".`);
    }
    if (typeof path !== "string" || !path.startsWith("/") || path.includes("?") || path.includes("#")) {
      throw new TypeError(`Module "${module.name}" must have an absolute pathname.`);
    }
    if (typeof handler !== "function") {
      throw new TypeError(`Module "${module.name}" must have a handler function.`);
    }

    const parts = path.split("/");
    const parameterNames = new Set();
    for (const part of parts) {
      if (!part.startsWith(":")) continue;
      const name = part.slice(1);
      if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(name) || parameterNames.has(name)) {
        throw new Error(`Invalid path parameter "${part}" in module "${module.name}".`);
      }
      if (!Object.hasOwn(module.pathArgs ?? {}, name)) {
        throw new Error(`Path parameter "${name}" in module "${module.name}" must be documented in pathArgs.`);
      }
      parameterNames.add(name);
    }
    const routeKey = `${normalizedMethod} ${path}`;
    const signature = `${normalizedMethod} ${parts.map((part) => part.startsWith(":") ? ":" : part).join("/")}`;
    if (routeSignatures.has(signature)) {
      throw new Error(`Duplicate API route: ${routeKey}.`);
    }
    routeSignatures.add(signature);

    const route = { module, method: normalizedMethod, path, handler, parts };
    routeDefinitions.push(route);
    if (parts.some((part) => part.startsWith(":"))) {
      dynamicRoutes.push(route);
    } else {
      staticRoutes.set(routeKey, route);
    }
  }
}
