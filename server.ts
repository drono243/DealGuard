import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  const isProduction = process.env.NODE_ENV === 'production';

  // Raw body parser for Razorpay webhook signature validation
  app.use(
    '/api/webhooks/razorpay',
    express.raw({ type: 'application/json' })
  );

  // JSON parser for standard API calls with support for base64 PDF uploads up to 20MB
  app.use(express.json({ limit: '35mb' }));
  app.use(express.urlencoded({ extended: true, limit: '35mb' }));

  // Mount API endpoints
  const createSubHandler = (await import('./api/subscription/create.js')).default;
  const verifySubHandler = (await import('./api/subscription/verify.js')).default;
  const cancelSubHandler = (await import('./api/subscription/cancel.js')).default;
  const statusSubHandler = (await import('./api/subscription/status.js')).default;
  const webhookHandler = (await import('./api/webhooks/razorpay.js')).default;
  const planSetupHandler = (await import('./api/plans/setup.js')).default;
  const dealValidateHandler = (await import('./api/deals/validate.js')).default;
  const analyzeTermsHandler = (await import('./api/deals/analyze-terms.js')).default;
  const extractPdfHandler = (await import('./api/deals/extract-pdf.js')).default;
  const contentAnalyzeHandler = (await import('./api/content/analyze.js')).default;
  const contentGapsHandler = (await import('./api/content/gaps.js')).default;
  const contentIdeasHandler = (await import('./api/content/ideas.js')).default;
  const contentScriptHandler = (await import('./api/content/script.js')).default;
  const contentStrategyHandler = (await import('./api/content/strategy.js')).default;

  // Safe async wrapper for API handlers
  const wrap = (fn: (req: any, res: any) => Promise<any>) => async (req: any, res: any, next: any) => {
    try {
      await fn(req, res);
    } catch (err) {
      next(err);
    }
  };

  app.post('/api/subscription/create', wrap(createSubHandler));
  app.post('/api/subscription/verify', wrap(verifySubHandler));
  app.post('/api/subscription/cancel', wrap(cancelSubHandler));
  app.get('/api/subscription/status', wrap(statusSubHandler));
  app.post('/api/webhooks/razorpay', wrap(webhookHandler));
  app.post('/api/plans/setup', wrap(planSetupHandler));
  app.post('/api/deals/validate', wrap(dealValidateHandler));
  app.post('/api/deals/analyze-terms', wrap(analyzeTermsHandler));
  app.post('/api/deals/extract-pdf', wrap(extractPdfHandler));
  app.post('/api/content/analyze', wrap(contentAnalyzeHandler));
  app.post('/api/content/gaps', wrap(contentGapsHandler));
  app.post('/api/content/ideas', wrap(contentIdeasHandler));
  app.post('/api/content/script', wrap(contentScriptHandler));
  app.post('/api/content/strategy', wrap(contentStrategyHandler));

  // Health check endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'DealGuard Subscription API', timestamp: new Date().toISOString() });
  });

  // Global JSON error handler for API routes
  app.use('/api', (err: any, _req: any, res: any, _next: any) => {
    console.error('[DealGuard API Error Caught]:', err);
    if (!res.headersSent) {
      res.status(500).json({
        error: 'Internal server error',
        details: err?.message || 'Unexpected server error',
      });
    }
  });

  if (!isProduction) {
    // Development mode with Vite dev middleware
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Production mode: serve built assets
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[DealGuard] Server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[DealGuard] Failed to start server:', err);
  process.exit(1);
});
