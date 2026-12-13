import { sendJson } from '../apiUtils.js';

export type RouteHandler = (req: any, res: any) => Promise<any>;

export function extractRouteAction(req: any, prefix: string): string {
  const qAction = req?.query?.action;
  if (typeof qAction === 'string' && qAction.trim()) {
    return qAction.trim().toLowerCase();
  }
  if (Array.isArray(qAction) && typeof qAction[0] === 'string' && qAction[0].trim()) {
    return qAction[0].trim().toLowerCase();
  }

  try {
    const rawUrl = typeof req?.url === 'string' ? req.url : '/';
    const pathname = new URL(rawUrl, 'http://localhost').pathname;
    const normPrefix = prefix.endsWith('/') ? prefix : `${prefix}/`;
    if (pathname.startsWith(normPrefix)) {
      const rest = pathname.slice(normPrefix.length).split('/')[0];
      return rest.trim().toLowerCase();
    }
  } catch {
    // Fall through to 404
  }

  return '';
}

export async function dispatchActionMap(
  req: any,
  res: any,
  prefix: string,
  routes: Record<string, RouteHandler>
): Promise<any> {
  const action = extractRouteAction(req, prefix);
  if (!action || !Object.prototype.hasOwnProperty.call(routes, action)) {
    return sendJson(res, 404, { error: 'API route not found' });
  }
  const handler = routes[action];
  return handler(req, res);
}
