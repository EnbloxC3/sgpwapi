import { API_PROPERTIES } from "@/core/api-info.js";
import { CONFIG } from "@/core/config.js";
import PLUGIN_CONFIG from "$/sgpwapi.plugins.json";
import { jsonResponse } from "@/core/response.js";

export default {
  name: "sgpwapi",
  description: "Sgpwapi information endpoint.",
  version: "1.0.0",
  method: "GET",
  path: "/sgpwapi",
  pathArgs: {},
  queryParams: {},
  headers: {},
  extraDocInfo: {},

  async handler({ router, options }) {
    const { version, name } = API_PROPERTIES;
    let response = {
      version,
      customName: name,
    };
    if (!options.hideConfigs) {
      response.config = CONFIG;
      response.pluginConfig = PLUGIN_CONFIG;
    }
    response.plugins = {};
    try {
      response.plugins = router.getPlugins();
    } catch (e) {
      response.plugins._error = {
        name: e.name,
        message: e.message,
      };
    }
    return jsonResponse(response);
  },
};
