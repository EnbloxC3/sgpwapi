import { POSSIBLE_ERRORS } from "./api-info";

export function getModuleMetadata(module) {
  const metadata = Object.fromEntries(
    Object.entries(module).filter(
      ([key, value]) =>
        key !== "handler" &&
        key !== "subroutes" &&
        key !== "pluginConfig" &&
        typeof value !== "function",
    ),
  );
  const possibleErrors = metadata.possibleErrors ?? [
    POSSIBLE_ERRORS.invalidRequest,
  ];
  const requiredBodyFields = metadata.requestBody?.schema?.required ?? [];
  const hasRequiredFields =
    [metadata.pathArgs, metadata.queryParams, metadata.headers].some((group) =>
      Object.values(group ?? {}).some((definition) => definition?.required),
    ) || requiredBodyFields.length > 0;
  const documentedErrors = [...possibleErrors];
  if (
    hasRequiredFields &&
    !documentedErrors.some(
      ({ code }) => code === POSSIBLE_ERRORS.missingRequiredField.code,
    )
  ) {
    documentedErrors.push(POSSIBLE_ERRORS.missingRequiredField);
  }
  if (
    !documentedErrors.some(
      ({ code }) => code === POSSIBLE_ERRORS.internalError.code,
    )
  ) {
    documentedErrors.push(POSSIBLE_ERRORS.internalError);
  }
  metadata.possibleErrors = documentedErrors;
  return metadata;
}

export function findModule(router, endpoint) {
  return router
    .getModules()
    .find(
      (module) => module.name === endpoint || module.path === `/${endpoint}`,
    );
}
