import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { loadFlight } from "./server/load.js";

function flightApi() {
  const handle = async (req, res, next) => {
    const path = req.url.split("?")[0];
    if (path !== "/api/flight") return next();
    try {
      const body = JSON.stringify(await loadFlight());
      res.setHeader("content-type", "application/json");
      res.setHeader("cache-control", "no-store");
      res.end(body);
    } catch {
      res.statusCode = 502;
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ error: "Live flight data is unavailable." }));
    }
  };
  return {
    name: "flight-api",
    configureServer(server) {
      server.middlewares.use(handle);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handle);
    },
  };
}

export default defineConfig({
  plugins: [react(), flightApi()],
});
