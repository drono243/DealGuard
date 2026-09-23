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

  // JSON parser for standard API calls
  app.use(express.json());

  // Mount API endpoints
  const createSubHandler = (await import('./api/subscription/create.js')).default;
  const verifySubHandler = (await import('./api/subscription/verify.js')).default;
  const cancelSubHandler = (await import('./api/subscription/cancel.js')).default;
  const statusSubHandler = (await import('./api/subscription/status.js')).default;
  const webhookHandler = (await import('./api/webhooks/razorpay.js')).default;
  const planSetupHandler = (await import('./api/plans/setup.js')).default;

  app.post('/api/subscription/create', (req, res) => createSubHandler(req, res));
  app.post('/api/subscription/verify', (req, res) => verifySubHandler(req, res));
  app.post('/api/subscription/cancel', (req, res) => cancelSubHandler(req, res));
  app.get('/api/subscription/status', (req, res) => statusSubHandler(req, res));
  app.post('/api/webhooks/razorpay', (req, res) => webhookHandler(req, res));
  app.post('/api/plans/setup', (req, res) => planSetupHandler(req, res));

  // Health check endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'DealGuard Subscription API', timestamp: new Date().toISOString() });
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
