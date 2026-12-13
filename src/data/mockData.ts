import { DealItem, FAQItem } from '../types';

export const HERO_DEALS: DealItem[] = [
  {
    id: 'deal-1',
    brand: 'NovaSkin',
    deliverables: '2 Reels',
    amount: 12000,
    dueDate: '2026-09-18',
    dueDateLabel: 'Due Sep 18',
    status: 'overdue',
    statusText: '8 days overdue',
    usageType: 'Paid advertising',
    usageExpiry: 'Oct 04',
    usageDaysRemaining: 12,
    platform: 'Instagram',
  },
  {
    id: 'deal-2',
    brand: 'CreatorFuel',
    deliverables: '1 Reel',
    amount: 8500,
    dueDate: '2026-09-29',
    dueDateLabel: 'Due Sep 29',
    status: 'due-soon',
    statusText: 'Due in 7 days',
    usageType: 'Organic usage',
    usageExpiry: 'Nov 12',
    usageDaysRemaining: 51,
    platform: 'Instagram',
  },
  {
    id: 'deal-3',
    brand: 'UrbanCase',
    deliverables: 'UGC Video Pack',
    amount: 7900,
    dueDate: '2026-10-04',
    dueDateLabel: 'Due Oct 04',
    status: 'invoice-sent',
    statusText: 'Invoice sent',
    usageType: 'Paid + organic',
    usageExpiry: 'Dec 02',
    usageDaysRemaining: 73,
    platform: 'UGC',
  },
];

export const PREVIEW_TABLE_DEALS = [
  {
    brand: 'NovaSkin',
    deal: '2 Reels',
    payment: '₹12,000',
    usage: '12 days',
    status: 'Action needed',
    statusVariant: 'danger' as const,
  },
  {
    brand: 'CreatorFuel',
    deal: '1 Reel',
    payment: '₹8,500',
    usage: '51 days',
    status: 'On track',
    statusVariant: 'warning' as const,
  },
  {
    brand: 'UrbanCase',
    deal: 'UGC',
    payment: '₹7,900',
    usage: '73 days',
    status: 'Paid',
    statusVariant: 'success' as const,
  },
  {
    brand: 'Kroma Audio',
    deal: 'YouTube Integration',
    payment: '₹18,500',
    usage: '19 days',
    status: 'Action needed',
    statusVariant: 'danger' as const,
  },
  {
    brand: 'Volt Energy',
    deal: '3 TikTok Shorts',
    payment: '₹14,000',
    usage: '84 days',
    status: 'On track',
    statusVariant: 'normal' as const,
  },
];

export const FAQ_LIST: FAQItem[] = [
  {
    question: 'How does the 7-day free trial and billing work?',
    answer:
      'You get 7 full days free with no credit card required, ₹0 charged, and zero automatic billing when the trial ends. If you decide to continue after your trial, you can choose Monthly (₹399/month) or Yearly (₹3,599/year). When activating a paid Razorpay subscription mandate, Razorpay places a temporary ₹5 authorization hold that is refunded per Razorpay and bank timelines.',
  },
  {
    question: 'Does DealGuard guarantee or collect brand payments for me?',
    answer:
      'No. Brands pay you directly through your bank account or payment provider. DealGuard focuses on payment visibility and follow-up preparation—tracking invoice due dates, surfacing overdue balances early, and preparing polite email or DM reminder drafts that you review and send.',
  },
  {
    question: 'How reliable is the AI Contract & Terms Checker?',
    answer:
      'DealGuard extracts clauses, summarizes payment/usage obligations, displays confidence indicators (High, Medium, Low), and shows the original contract excerpt side-by-side so you can verify everything directly. AI extraction is informational only, not legal advice, and absence of a flag does not guarantee legal safety.',
  },
  {
    question: 'Can I cancel anytime and keep or export my data?',
    answer:
      'Yes. You can cancel anytime with one click directly inside Settings (takes effect immediately; email cancellation requests at support@dealguard.app can take up to 24 business hours). You keep full access until the end of your paid period and can export all deals as CSV or JSON anytime.',
  },
  {
    question: 'How do I permanently delete my DealGuard account?',
    answer:
      'You can permanently delete your entire account and all stored deals directly inside Settings → Delete Account (or by emailing privacy@dealguard.app if you no longer have access). Confirming self-service deletion cancels any active subscription and deletes your deals, subscription record, and authentication account immediately.',
  },
  {
    question: 'What happens when usage rights expire?',
    answer:
      'DealGuard flags upcoming licensing end dates on your dashboard and Usage Rights view so you can follow up before paid ads or whitelisting continue past the agreed term, or convert an expiring deal directly into a linked renewal deal.',
  },
];

