import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import adminHandler from "./api/admin";
import financialInsightHandler from "./api/generate-financial-insight";
import livingCostEstimateHandler from "./api/generate-living-cost-estimate";

type ApiHandler = (req: any, res: any) => Promise<unknown> | unknown;

function mountApi(handler: ApiHandler): express.RequestHandler {
  return (req, res, next) => {
    Promise.resolve(handler(req, res)).catch(next);
  };
}

async function startServer() {
  const app = express();
  const rawPort = process.env.PORT?.trim();
  const PORT = rawPort
    ? Number(rawPort)
    : process.env.KUBERNETES_SERVICE_HOST
      ? 80
      : 3000;
  const isProd = process.env.NODE_ENV === "production";

  app.use(express.json());

  app.get("/healthz", (_req, res) => {
    res.status(200).json({ ok: true });
  });

  app.all("/api/admin", mountApi(adminHandler));
  app.all("/api/generate-financial-insight", mountApi(financialInsightHandler));
  app.all("/api/generate-living-cost-estimate", mountApi(livingCostEstimateHandler));

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath =
      path.basename(__dirname) === "dist"
        ? __dirname
        : path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      if (req.path.startsWith("/api/")) {
        res.status(404).json({ error: "Not found" });
        return;
      }
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, () => {
    console.log(`[Senrei Server] Running on http://localhost:${PORT} (${isProd ? "production" : "development"})`);
  });
}

startServer().catch(console.error);
