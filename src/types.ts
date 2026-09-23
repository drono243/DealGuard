export type PaymentStatus = 'pending' | 'paid' | 'overdue';
export type DealStatus = 'active' | 'completed' | 'cancelled';
export type UsageType = 'none' | 'organic' | 'paid_ads' | 'paid_and_organic';

export interface DbProfile {
  id: string;
  user_id: string;
  full_name: string | null;
  email: string | null;
  created_at: string;
}

export interface DbDeal {
  id: string;
  user_id: string;
  brand_name: string;
  deal_amount: number;
  currency: string;
  deliverables?: string | null;
  payment_due_date?: string | null;
  payment_status: PaymentStatus;
  usage_start_date?: string | null;
  usage_end_date?: string | null;
  usage_type: UsageType;
  follow_up_date?: string | null;
  deal_status: DealStatus;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface DealItem {
  id: string;
  brand: string;
  deliverables: string;
  amount: number;
  dueDate: string;
  dueDateLabel: string;
  status: 'overdue' | 'due-soon' | 'invoice-sent' | 'paid' | 'action-needed' | 'on-track';
  statusText: string;
  usageType: 'Paid advertising' | 'Organic usage' | 'Paid + organic' | 'Full buyout';
  usageExpiry: string;
  usageDaysRemaining: number;
  exclusivity?: string;
  platform: 'YouTube' | 'Instagram' | 'TikTok' | 'UGC';
}

export interface MetricCardData {
  label: string;
  value: string | number;
  highlight?: boolean;
  subtext?: string;
  statusType?: 'danger' | 'warning' | 'normal' | 'success';
}

export interface FAQItem {
  question: string;
  answer: string;
}

export type SubscriptionStatus =
  | 'created'
  | 'authenticated'
  | 'trialing'
  | 'active'
  | 'pending'
  | 'past_due'
  | 'halted'
  | 'cancelled'
  | 'completed'
  | 'expired';

export type SubscriptionAccessState =
  | 'TRIALING'
  | 'ACTIVE'
  | 'PAST_DUE'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'NO_SUBSCRIPTION';

export interface DbSubscription {
  id: string;
  user_id: string;
  razorpay_customer_id: string | null;
  razorpay_subscription_id: string | null;
  razorpay_plan_id: string | null;
  status: SubscriptionStatus;
  trial_start: string | null;
  trial_end: string | null;
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  created_at: string;
  updated_at: string;
}

export interface SubscriptionStatusResponse {
  status: SubscriptionAccessState;
  rawStatus: SubscriptionStatus | null;
  isPremium: boolean;
  trialEnd: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  subscriptionId: string | null;
  planName: string;
  amount: number;
  hasUsedTrial: boolean;
}

