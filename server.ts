import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import {
  assertServerSupabaseConfigured,
  isProductionRuntime,
} from './src/server/supabaseAdmin.js';

// Load environment variables
dotenv.config();

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  const isProduction = isProductionRuntime();

  // Fail closed in production if required server-side Supabase credentials are missing
  if (isProduction) {
    assertServerSupabaseConfigured();
  }

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Defensive HTTP Security Headers
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(), usb=(), bluetooth=(), magnetometer=(), gyroscope=(), accelerometer=(), payment=(self "https://api.razorpay.com" "https://checkout.razorpay.com")'
    );
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    if (isProduction && (req.secure || req.headers['x-forwarded-proto'] === 'https')) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  // Never allow shared caching of API responses
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'private, no-store');
    next();
  });

  // Early Content-Length size enforcement BEFORE body parsers buffer payloads
  app.use('/api', (req, res, next) => {
    const rawLen = req.headers['content-length'];
    if (rawLen !== undefined) {
      const len = Number(Array.isArray(rawLen) ? rawLen[0] : rawLen);
      const maxBytes =
        req.path === '/deals/extract-pdf'
          ? 30 * 1024 * 1024
          : req.path === '/webhooks/razorpay'
          ? 1024 * 1024
          : 1024 * 1024;
      if (Number.isFinite(len) && len > maxBytes) {
        return res.status(413).json({
          error: `Request payload exceeds the maximum permitted size of ${Math.round(maxBytes / (1024 * 1024)) || 1}MB.`,
          code: 'PAYLOAD_TOO_LARGE',
        });
      }
    }
    next();
  });

  // Raw body parser for Razorpay webhook signature validation
  app.use(
    '/api/webhooks/razorpay',
    express.raw({ type: 'application/json', limit: '1mb' })
  );

  // Large body limit ONLY for PDF base64 contract uploads
  app.use(
    '/api/deals/extract-pdf',
    express.json({ limit: '30mb' })
  );

  // Strict 1MB body limit for all standard API endpoints to prevent memory exhaustion
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // Lazy async wrapper so heavy API modules (e.g. pdf-parse, genai) only load when invoked
  const lazy = (loader: () => Promise<{ default: (req: any, res: any) => Promise<any> }>) => {
    let cached: ((req: any, res: any) => Promise<any>) | null = null;
    return async (req: any, res: any, next: any) => {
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

  app.get('/api/auth/config', lazy(() => import('./src/server/handlers/auth/config.js')));
  app.post('/api/auth/signup', lazy(() => import('./src/server/handlers/auth/signup.js')));
  app.post('/api/auth/login', lazy(() => import('./src/server/handlers/auth/login.js')));
  app.post('/api/auth/resend', lazy(() => import('./src/server/handlers/auth/resend.js')));

  app.post('/api/subscription/trial', lazy(() => import('./src/server/handlers/subscription/trial.js')));
  app.post('/api/subscription/create', lazy(() => import('./src/server/handlers/subscription/create.js')));
  app.post('/api/subscription/verify', lazy(() => import('./src/server/handlers/subscription/verify.js')));
  app.post('/api/subscription/cancel', lazy(() => import('./src/server/handlers/subscription/cancel.js')));
  app.get('/api/subscription/status', lazy(() => import('./src/server/handlers/subscription/status.js')));
  app.post('/api/webhooks/razorpay', lazy(() => import('./api/webhooks/razorpay.js')));
  app.post('/api/plans/setup', lazy(() => import('./api/plans/setup.js')));
  app.post('/api/deals/validate', lazy(() => import('./src/server/handlers/deals/validate.js')));
  app.post('/api/deals/analyze-terms', lazy(() => import('./src/server/handlers/deals/analyze-terms.js')));
  app.post('/api/deals/extract-pdf', lazy(() => import('./api/deals/extract-pdf.js')));
  app.post('/api/deals/extract-deal', lazy(() => import('./src/server/handlers/deals/extract-deal.js')));
  app.all('/api/deals/unsubscribe', lazy(() => import('./src/server/handlers/deals/unsubscribe.js')));
  app.all('/api/deals/cron-reminders', lazy(() => import('./src/server/handlers/deals/cron-reminders.js')));
  app.post('/api/deals/test-reminder', lazy(() => import('./src/server/handlers/deals/test-reminder.js')));
  app.post('/api/account/delete', lazy(() => import('./api/account/delete.js')));
  app.post('/api/content', lazy(() => import('./api/content.js')));

  // Health & auth diagnostic endpoint
  app.get('/api/health', lazy(() => import('./api/health.js')));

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
    const distPath = path.resolve(process.cwd(), 'dist');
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
