import { authenticateRequest } from '../src/server/supabaseAdmin.js';
import { getSubscriptionStatus } from '../src/server/subscriptionService.js';
import {
  analyzeCompetitorContent,
  findContentGaps,
  generateContentIdeas,
  buildScript,
  generateContentStrategy,
} from '../src/server/contentAnalyzer.js';
import { sendJson, parseJsonBody } from '../src/server/apiUtils.js';
import { enforceRateLimit } from '../src/server/rateLimiter.js';
import { validateSafeUrl, safeFetchUrl } from '../src/server/ssrfGuard.js';

export default async function handler(req: any, res: any) {
  try {
    if (req.method !== 'POST') {
      res.setHeader?.('Allow', 'POST');
      return sendJson(res, 405, { error: 'Method not allowed' });
    }

    const authHeader = req.headers?.authorization || req.headers?.Authorization;
    const user = await authenticateRequest(authHeader);

    if (!user) {
      return sendJson(res, 401, { error: 'Authentication required. Please log in.' });
    }

    // Rate Limiting: Max 30 content intelligence requests per minute per user
    if (enforceRateLimit(req, res, user.id, { limit: 30, windowMs: 60000, prefix: 'content' })) {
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

    const body = await parseJsonBody(req);
    const mode = (body?.mode || '').toLowerCase().trim();

    if (!mode) {
      return sendJson(res, 400, {
        error: 'Missing required "mode" field. Supported modes: "analyze", "gaps", "ideas", "script", "strategy".',
      });
    }

    switch (mode) {
      case 'analyze': {
        let content = (body?.content || body?.transcript || '').trim();
        const candidateUrl = (body?.url || body?.competitorUrl || '').trim();

        // SSRF-safe URL fetching if URL is provided directly or passed as content
        if (candidateUrl || /^https?:\/\//i.test(content)) {
          const targetUrl = candidateUrl || content;
          try {
            await validateSafeUrl(targetUrl);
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
          niche: typeof body?.niche === 'string' ? body.niche.slice(0, 200) : undefined,
          audience: typeof body?.audience === 'string' ? body.audience.slice(0, 200) : undefined,
          platform: typeof body?.platform === 'string' ? body.platform.slice(0, 100) : undefined,
          competitorName: typeof body?.competitorName === 'string' ? body.competitorName.slice(0, 150) : undefined,
        });

        return sendJson(res, 200, result);
      }

      case 'gaps': {
        let contents: string[] = [];

        if (Array.isArray(body?.contents)) {
          contents = body.contents
            .map((c: any) => (typeof c === 'string' ? c.trim() : ''))
            .filter((c: string) => c.length >= 15);
        } else if (typeof body?.combinedContent === 'string' && body.combinedContent.trim()) {
          contents = body.combinedContent
            .split(/(?:\r?\n){2,}|---|==+/g)
            .map((c: string) => c.trim())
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
          niche: body?.niche,
          audience: body?.audience,
          platform: body?.platform,
        });

        return sendJson(res, 200, result);
      }

      case 'ideas': {
        const niche = (body?.niche || '').trim();
        const audience = (body?.audience || '').trim();

        if (!niche && !audience && !body?.competitorContext) {
          return sendJson(res, 400, {
            error: 'Please specify your niche or audience to generate relevant content ideas.',
          });
        }

        const result = await generateContentIdeas({
          niche: niche || 'Content Creator',
          audience: audience || 'Target Followers',
          platform: body?.platform || 'Instagram Reels / YouTube Shorts',
          goal: body?.goal || 'Build Authority & Educate',
          competitorContext: body?.competitorContext,
        });

        return sendJson(res, 200, result);
      }

      case 'script': {
        const ideaTitle = (body?.ideaTitle || body?.title || '').trim();
        const coreAngle = (body?.coreAngle || body?.angle || '').trim();

        if (!ideaTitle && !coreAngle) {
          return sendJson(res, 400, {
            error: 'Please provide the idea title and core angle to build the script.',
          });
        }

        const result = await buildScript({
          ideaTitle: ideaTitle || 'Original Creator Video',
          coreAngle: coreAngle || ideaTitle,
          hook: body?.hook,
          platform: body?.platform,
          duration: body?.duration || '30 sec',
          tone: body?.tone || 'Direct & Educational',
          niche: body?.niche,
          audience: body?.audience,
          cta: body?.cta,
        });

        return sendJson(res, 200, result);
      }

      case 'strategy': {
        const niche = (body?.niche || '').trim();
        const audience = (body?.audience || '').trim();
        const goals = (body?.goals || body?.goal || '').trim();

        if (!niche && !audience && !goals) {
          return sendJson(res, 400, {
            error: 'Please describe your niche, audience, and goals to build your content strategy.',
          });
        }

        const result = await generateContentStrategy({
          niche: niche || 'Creator Niche',
          audience: audience || 'Target Community',
          goals: goals || 'Build Long-Term Authority and Audience Trust',
          platform: body?.platform,
          competitorInsights: body?.competitorInsights,
        });

        return sendJson(res, 200, result);
      }

      default:
        return sendJson(res, 400, {
          error: `Invalid mode "${mode}". Supported modes are: "analyze", "gaps", "ideas", "script", "strategy".`,
        });
    }
  } catch (error: any) {
    const statusCode = error?.status || (error?.retryable ? 503 : 500);
    console.error(`[DealGuard API Error: /api/content]: ${error?.message || error}`);
    return sendJson(res, statusCode, {
      error: error?.message || 'Failed to process content request. Please try again.',
      code: error?.code,
    });
  }
}
