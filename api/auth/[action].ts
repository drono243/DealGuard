import { dispatchActionMap } from '../../src/server/handlers/dispatchAction.js';
import configHandler from '../../src/server/handlers/auth/config.js';
import loginHandler from '../../src/server/handlers/auth/login.js';
import signupHandler from '../../src/server/handlers/auth/signup.js';
import resendHandler from '../../src/server/handlers/auth/resend.js';

const AUTH_ROUTES = {
  config: configHandler,
  login: loginHandler,
  signup: signupHandler,
  resend: resendHandler,
};

export default async function handler(req: any, res: any) {
  return dispatchActionMap(req, res, '/api/auth', AUTH_ROUTES);
}
