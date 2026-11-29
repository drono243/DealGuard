// server.ts
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
dotenv.config();
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3e3;
  const isProduction = process.env.NODE_ENV === "production";
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
    next();
  });
  app.use(
    "/api/webhooks/razorpay",
    express.raw({ type: "application/json", limit: "2mb" })
  );
  app.use(
    "/api/deals/extract-pdf",
    express.json({ limit: "30mb" })
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));
  const lazy = (loader) => {
    let cached = null;
    return async (req, res, next) => {
      try {
        if (!cached) {
          cached = (await loader()).default;
        }
        await cached(req, res);
      } catch (err) {
        next(err);
      }
    };
  };
  app.post("/api/subscription/trial", lazy(() => import("./trial-774JSBR6.js")));
  app.post("/api/subscription/create", lazy(() => import("./create-4BOJGKBQ.js")));
  app.post("/api/subscription/verify", lazy(() => import("./verify-V4WNVMZH.js")));
  app.post("/api/subscription/cancel", lazy(() => import("./cancel-6K5MP3VG.js")));
  app.get("/api/subscription/status", lazy(() => import("./status-5EIRACAH.js")));
  app.post("/api/webhooks/razorpay", lazy(() => import("./razorpay-GRYHFQBV.js")));
  app.post("/api/plans/setup", lazy(() => import("./setup-UYUIJCIP.js")));
  app.post("/api/deals/validate", lazy(() => import("./validate-HMUDXU2U.js")));
  app.post("/api/deals/analyze-terms", lazy(() => import("./analyze-terms-VBZZKMDD.js")));
  app.post("/api/deals/extract-pdf", lazy(() => import("./extract-pdf-IEBTYIS6.js")));
  app.post("/api/content", lazy(() => import("./content-Q3AUNKHP.js")));
  app.get("/api/health", lazy(() => import("./health-DHM6B4UT.js")));
  app.use("/api", (err, _req, res, _next) => {
    console.error("[DealGuard API Error Caught]:", err?.message || err);
    if (!res.headersSent) {
      const isClientError = typeof err?.status === "number" && err.status >= 400 && err.status < 500;
      const status = isClientError ? err.status : 500;
      const errorMessage = isClientError ? err.message : "Internal server error. Please check your connection and try again.";
      res.status(status).json({
        error: errorMessage
      });
    }
  });
  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[DealGuard] Server listening on port ${PORT}`);
  });
}
startServer().catch((err) => {
  console.error("[DealGuard] Failed to start server:", err);
  process.exit(1);
});
