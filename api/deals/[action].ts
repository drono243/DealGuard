import { dispatchActionMap } from '../../src/server/handlers/dispatchAction.js';
import validateHandler from '../../src/server/handlers/deals/validate.js';
import analyzeTermsHandler from '../../src/server/handlers/deals/analyze-terms.js';
import extractDealHandler from '../../src/server/handlers/deals/extract-deal.js';
import unsubscribeHandler from '../../src/server/handlers/deals/unsubscribe.js';
import cronRemindersHandler from '../../src/server/handlers/deals/cron-reminders.js';
import testReminderHandler from '../../src/server/handlers/deals/test-reminder.js';

const DEALS_ROUTES = {
  validate: validateHandler,
  'analyze-terms': analyzeTermsHandler,
  'extract-deal': extractDealHandler,
  unsubscribe: unsubscribeHandler,
  'cron-reminders': cronRemindersHandler,
  'test-reminder': testReminderHandler,
};

export default async function handler(req: any, res: any) {
  return dispatchActionMap(req, res, '/api/deals', DEALS_ROUTES);
}
