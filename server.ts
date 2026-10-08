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

  // Defensive HTTP Security Headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });

  // Raw body parser for Razorpay webhook signature validation
  app.use(
    '/api/webhooks/razorpay',
    express.raw({ type: 'application/json', limit: '2mb' })
  );

  // Large body limit ONLY for PDF base64 contract uploads
  app.use(
    '/api/deals/extract-pdf',
    express.json({ limit: '30mb' })
  );

  // Strict 1MB body limit for all standard API endpoints to prevent memory exhaustion
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // Mount API endpoints
  const createSubHandler = (await import('./api/subscription/create.js')).default;
  const trialSubHandler = (await import('./api/subscription/trial.js')).default;
  const verifySubHandler = (await import('./api/subscription/verify.js')).default;
  const cancelSubHandler = (await import('./api/subscription/cancel.js')).default;
  const statusSubHandler = (await import('./api/subscription/status.js')).default;
  const webhookHandler = (await import('./api/webhooks/razorpay.js')).default;
  const planSetupHandler = (await import('./api/plans/setup.js')).default;
  const dealValidateHandler = (await import('./api/deals/validate.js')).default;
  const analyzeTermsHandler = (await import('./api/deals/analyze-terms.js')).default;
  const extractPdfHandler = (await import('./api/deals/extract-pdf.js')).default;
  const contentHandler = (await import('./api/content.js')).default;

  // Safe async wrapper for API handlers
  const wrap = (fn: (req: any, res: any) => Promise<any>) => async (req: any, res: any, next: any) => {
    try {
      await fn(req, res);
    } catch (err) {
      next(err);
    }
  };

  app.post('/api/subscription/trial', wrap(trialSubHandler));
  app.post('/api/subscription/create', wrap(createSubHandler));
  app.post('/api/subscription/verify', wrap(verifySubHandler));
  app.post('/api/subscription/cancel', wrap(cancelSubHandler));
  app.get('/api/subscription/status', wrap(statusSubHandler));
  app.post('/api/webhooks/razorpay', wrap(webhookHandler));
  app.post('/api/plans/setup', wrap(planSetupHandler));
  app.post('/api/deals/validate', wrap(dealValidateHandler));
  app.post('/api/deals/analyze-terms', wrap(analyzeTermsHandler));
  app.post('/api/deals/extract-pdf', wrap(extractPdfHandler));
  app.post('/api/content', wrap(contentHandler));

  // Health check endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'DealGuard Subscription API', timestamp: new Date().toISOString() });
  });

  // Global JSON error handler for API routes
  app.use('/api', (err: any, _req: any, res: any, _next: any) => {
    console.error('[DealGuard API Error Caught]:', err?.message || err);
    if (!res.headersSent) {
      const isClientError = typeof err?.status === 'number' && err.status >= 400 && err.status < 500;
      const status = isClientError ? err.status : 500;
      const errorMessage = isClientError
        ? err.message
        : 'Internal server error. Please check your connection and try again.';
      res.status(status).json({
        error: errorMessage,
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
