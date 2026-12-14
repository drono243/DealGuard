import { authenticateRequest } from '../src/server/supabaseAdmin.js';
import { getSubscriptionStatus, SubscriptionServiceError } from '../src/server/subscriptionService.js';
import {
  analyzeCompetitorContent,
  findContentGaps,
  generateContentIdeas,
  buildScript,
  generateContentStrategy,
} from '../src/server/contentAnalyzer.js';
import {
  sendJson,
  parseJsonBody,
  PayloadTooLargeError,
  InvalidJsonError,
} from '../src/server/apiUtils.js';
import { enforceRateLimit, getClientIp } from '../src/server/rateLimiter.js';
import { safeFetchUrl } from '../src/server/ssrfGuard.js';

export default async function handler(req: any, res: any) {
  try {
    if (req.method !== 'POST') {
      res.setHeader?.('Allow', 'POST');
      return sendJson(res, 405, { error: 'Method not allowed' });
    }

    // Pre-auth IP rate limit before Supabase JWT verification
    const clientIp = getClientIp(req);
    if (await enforceRateLimit(req, res, clientIp, { limit: 60, windowMs: 60000, prefix: 'content-ip' })) {
      return;
    }

    const authHeader = req.headers?.authorization || req.headers?.Authorization;
    const user = await authenticateRequest(authHeader);

    if (!user) {
      return sendJson(res, 401, { error: 'Authentication required. Please log in.' });
    }

    // Rate Limiting: Max 30 content intelligence requests per minute per user
    if (await enforceRateLimit(req, res, user.id, { limit: 30, windowMs: 60000, prefix: 'content' })) {
      return;
    }

    // Subscription Access Control: Verify active trial or paid subscription
    const subStatus = await getSubscriptionStatus(user.id);
    if (!subStatus.isPremium) {
      return sendJson(res, 403, {
        error: 'An active subscription or free trial is required to use Content Intelligence tools.',
        code: 'SUBSCRIPTION_REQUIRED',
      });
    }

    const body = await parseJsonBody(req, 512 * 1024);
    const cleanStr = (val: unknown, maxLen: number): string =>
      typeof val === 'string' ? val.trim().slice(0, maxLen) : '';
    const mode = cleanStr(body?.mode, 32).toLowerCase();

    if (!mode) {
      return sendJson(res, 400, {
        error: 'Missing required "mode" field. Supported modes: "analyze", "gaps", "ideas", "script", "strategy".',
      });
    }

    switch (mode) {
      case 'analyze': {
        let content = cleanStr(body?.content ?? body?.transcript, 50000);
        const candidateUrl = cleanStr(body?.url ?? body?.competitorUrl, 2048);

        // SSRF-safe URL fetching with single DNS resolution & IP pinning
        if (candidateUrl || /^https?:\/\//i.test(content)) {
          const targetUrl = candidateUrl || content;
          try {
            const fetched = await safeFetchUrl(targetUrl, {
              maxRedirects: 3,
              maxSizeBytes: 1024 * 512, // 512KB max
              timeoutMs: 6000,
            });

            // Clean fetched text/html
            const textContent = fetched.text
              .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
              .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
              .replace(/<[^>]+>/g, ' ')
              .replace(/\s+/g, ' ')
              .trim();

            if (textContent.length >= 20) {
              content = textContent;
            }
          } catch (urlErr: any) {
            return sendJson(res, 400, {
              error: `Unable to access URL: ${urlErr.message || 'Restricted or invalid address'}`,
              code: 'SSRF_BLOCKED',
            });
          }
        }

        if (!content) {
          return sendJson(res, 400, {
            error: 'Please provide the competitor transcript, caption, or content text to analyze.',
          });
        }

        if (content.length < 20) {
          return sendJson(res, 400, {
            error: 'Content is too short to analyze. Please provide at least a few sentences or full transcript.',
          });
        }

        if (content.length > 50000) {
          return sendJson(res, 400, {
            error: 'Content exceeds the 50,000 character limit.',
          });
        }

        const result = await analyzeCompetitorContent({
          content,
          niche: cleanStr(body?.niche, 200) || undefined,
          audience: cleanStr(body?.audience, 200) || undefined,
          platform: cleanStr(body?.platform, 100) || undefined,
          competitorName: cleanStr(body?.competitorName, 150) || undefined,
        });

        return sendJson(res, 200, result);
      }

      case 'gaps': {
        let contents: string[] = [];

        if (Array.isArray(body?.contents)) {
          contents = body.contents
            .map((c: unknown) => cleanStr(c, 15000))
            .filter((c: string) => c.length >= 15);
        } else if (typeof body?.combinedContent === 'string' && body.combinedContent.trim()) {
          contents = body.combinedContent
            .slice(0, 100000)
            .split(/(?:\r?\n){2,}|---|==+/g)
            .map((c: string) => c.trim().slice(0, 15000))
            .filter((c: string) => c.length >= 15);
        }

        if (contents.length < 2) {
          return sendJson(res, 400, {
            error: 'Please provide at least 2 distinct competitor posts or transcripts to compare and identify gaps.',
          });
        }

        if (contents.length > 25) {
          contents = contents.slice(0, 25);
        }

        const result = await findContentGaps({
          contents,
          niche: cleanStr(body?.niche, 200) || undefined,
          audience: cleanStr(body?.audience, 200) || undefined,
          platform: cleanStr(body?.platform, 100) || undefined,
        });

        return sendJson(res, 200, result);
      }

      case 'ideas': {
        const niche = cleanStr(body?.niche, 200);
        const audience = cleanStr(body?.audience, 200);
        const competitorContext = cleanStr(body?.competitorContext, 4000);

        if (!niche && !audience && !competitorContext) {
          return sendJson(res, 400, {
            error: 'Please specify your niche or audience to generate relevant content ideas.',
          });
        }

        const result = await generateContentIdeas({
          niche: niche || 'Content Creator',
          audience: audience || 'Target Followers',
          platform: cleanStr(body?.platform, 100) || 'Instagram Reels & YouTube Shorts',
          goal: cleanStr(body?.goal, 200) || 'Build Authority & Educate',
          competitorContext: competitorContext || undefined,
        });

        return sendJson(res, 200, result);
      }

      case 'script': {
        const ideaTitle = cleanStr(body?.ideaTitle ?? body?.title, 300);
        const coreAngle = cleanStr(body?.coreAngle ?? body?.angle, 1000);

        if (!ideaTitle && !coreAngle) {
          return sendJson(res, 400, {
            error: 'Please provide the idea title and core angle to build the script.',
          });
        }

        const result = await buildScript({
          ideaTitle: ideaTitle || 'Original Creator Video',
          coreAngle: coreAngle || ideaTitle,
          hook: cleanStr(body?.hook, 500) || undefined,
          platform: cleanStr(body?.platform, 100) || undefined,
          duration: cleanStr(body?.duration, 40) || '30 sec',
          tone: cleanStr(body?.tone, 60) || 'Direct & Educational',
          niche: cleanStr(body?.niche, 200) || undefined,
          audience: cleanStr(body?.audience, 200) || undefined,
          cta: cleanStr(body?.cta, 300) || undefined,
        });

        return sendJson(res, 200, result);
      }

      case 'strategy': {
        const niche = cleanStr(body?.niche, 200);
        const audience = cleanStr(body?.audience, 200);
        const goals = cleanStr(body?.goals ?? body?.goal, 400);

        if (!niche && !audience && !goals) {
          return sendJson(res, 400, {
            error: 'Please describe your niche, audience, and goals to build your content strategy.',
          });
        }

        const result = await generateContentStrategy({
          niche: niche || 'Creator Niche',
          audience: audience || 'Target Community',
          goals: goals || 'Build Long-Term Authority and Audience Trust',
          platform: cleanStr(body?.platform, 100) || undefined,
          competitorInsights: cleanStr(body?.competitorInsights, 3000) || undefined,
        });

        return sendJson(res, 200, result);
      }

      default:
        return sendJson(res, 400, {
          error: `Invalid mode "${mode}". Supported modes are: "analyze", "gaps", "ideas", "script", "strategy".`,
        });
    }
  } catch (error: any) {
    if (error instanceof PayloadTooLargeError || error instanceof InvalidJsonError) {
      return sendJson(res, error.status, { error: error.message, code: error.code });
    }
    if (error instanceof SubscriptionServiceError) {
      return sendJson(res, error.status, { error: error.message, code: error.code });
    }
    const statusCode = error?.status || (error?.retryable ? 503 : 500);
    console.error(`[DealGuard API Error: /api/content]: ${error?.message || error}`);
    const isSafeActionableCode =
      error?.code === 'CONFIG_ERROR' ||
      error?.code === 'CONFIG_MISSING' ||
      error?.code === 'RATE_LIMIT_EXCEEDED';
    const safeMessage =
      (statusCode >= 400 && statusCode < 500) || isSafeActionableCode
        ? error?.message || 'Invalid request parameters.'
        : statusCode === 503
        ? 'Content intelligence service is temporarily busy. Please try again shortly.'
        : 'Failed to process content request. Please try again.';
    return sendJson(res, statusCode, {
      error: safeMessage,
      code: error?.code,
    });
  }
}
