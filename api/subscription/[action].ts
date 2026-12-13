import { dispatchActionMap } from '../../src/server/handlers/dispatchAction.js';
import trialHandler from '../../src/server/handlers/subscription/trial.js';
import createHandler from '../../src/server/handlers/subscription/create.js';
import verifyHandler from '../../src/server/handlers/subscription/verify.js';
import cancelHandler from '../../src/server/handlers/subscription/cancel.js';
import statusHandler from '../../src/server/handlers/subscription/status.js';

const SUBSCRIPTION_ROUTES = {
  trial: trialHandler,
  create: createHandler,
  verify: verifyHandler,
  cancel: cancelHandler,
  status: statusHandler,
};

export default async function handler(req: any, res: any) {
  return dispatchActionMap(req, res, '/api/subscription', SUBSCRIPTION_ROUTES);
}
