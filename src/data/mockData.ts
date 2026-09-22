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
    question: 'Who is DealGuard for?',
    answer:
      'DealGuard is built for small and mid-sized creators (typically 5K–100K followers on YouTube, Instagram, TikTok, or UGC) who actively receive paid brand deals and currently track them across DMs, emails, Notes, and messy spreadsheets.',
  },
  {
    question: 'Do I need a manager or agency?',
    answer:
      'No. DealGuard is specifically designed for self-managed creators. If you handle your own brand negotiations, agreements, and invoices, DealGuard gives you the clarity of an agency manager without the 20% commission cut.',
  },
  {
    question: 'Does DealGuard receive my brand payments?',
    answer:
      'No. Your money goes directly from the brand to your bank account or payment provider as usual. DealGuard tracks invoice dates, payment terms, follow-ups, and usage rights so you always know who owes you what and when to follow up.',
  },
  {
    question: 'Can I track Instagram and YouTube deals?',
    answer:
      'Yes. You can track deals across Instagram (Reels, Stories, Posts), YouTube (Dedicated, Integrations, Shorts), TikTok, and custom UGC contracts with specific deliverable schedules and usage terms.',
  },
  {
    question: 'What happens when usage rights expire?',
    answer:
      'DealGuard sends proactive alerts 14 and 3 days before any brand\'s usage period or ad-whitelisting window ends. This lets you reach out before they illegally continue running ads with your face, or pitch an extension fee for continued usage.',
  },
  {
    question: 'Can I cancel anytime?',
    answer:
      'Yes, absolutely. There are no annual lock-ins or contracts. You can cancel your subscription at any time with one click directly from your account settings, and easily export all your historical deal records.',
  },
];
