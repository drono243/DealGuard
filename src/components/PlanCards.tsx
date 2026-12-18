import React from 'react';
import { Check } from 'lucide-react';

export interface PlanCardAction {
  id?: string;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
  loadingLabel?: string;
  confirmed?: boolean;
  icon?: React.ReactNode;
}

export interface PlanCardSecondaryAction {
  id?: string;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}

export interface PlanCardItem {
  id: string;
  name: string;
  badge?: string;
  badgeTone?: 'accent' | 'success' | 'neutral' | 'warning' | 'danger';
  price: string;
  periodSuffix?: string;
  description: string;
  features: string[];
  featuresLabel?: string;
  highlighted?: boolean;
  primaryAction?: PlanCardAction;
  secondaryAction?: PlanCardSecondaryAction;
  metaContent?: React.ReactNode;
  footerNote?: string;
}

interface PlanCardsProps {
  plans: PlanCardItem[];
  layout?: 'auto' | 'single-centered' | 'single-full';
  className?: string;
}

const BADGE_CLASS_MAP: Record<NonNullable<PlanCardItem['badgeTone']>, string> = {
  accent: 'dg-badge dg-badge-accent',
  success: 'dg-badge dg-badge-success',
  neutral: 'dg-badge dg-badge-neutral',
  warning: 'dg-badge dg-badge-warning',
  danger: 'dg-badge dg-badge-danger',
};

export const PlanCards: React.FC<PlanCardsProps> = ({
  plans,
  layout = 'auto',
  className = '',
}) => {
  const isSingle = plans.length === 1;

  const containerClass = isSingle
    ? layout === 'single-full'
      ? `w-full ${className}`
      : `w-full max-w-[460px] mx-auto ${className}`
    : `w-full max-w-[900px] mx-auto grid grid-cols-1 min-[800px]:grid-cols-2 gap-6 items-stretch ${className}`;

  return (
    <div className={containerClass}>
      {plans.map((plan) => {
        const isHighlighted = Boolean(plan.highlighted);
        const badgeClass = BADGE_CLASS_MAP[plan.badgeTone || (isHighlighted ? 'accent' : 'neutral')];

        const cardClass = [
          'min-w-0 flex flex-col h-full rounded-2xl bg-[var(--bg-surface)] overflow-hidden text-left',
          'transition-[border-color,box-shadow,transform] duration-200 ease-out motion-reduce:transition-none',
          isHighlighted
            ? 'border-[1.5px] border-[var(--accent)] shadow-[var(--shadow-card-hover)] min-[800px]:-translate-y-1 order-first min-[800px]:order-none'
            : 'border border-[var(--border)] shadow-[var(--shadow-card)]',
        ].join(' ');

        const topSectionClass = [
          'flex-1 flex flex-col justify-between p-6 sm:p-7 border-b border-[var(--border)]',
          isHighlighted ? 'bg-[var(--accent-soft)]' : 'bg-[var(--bg-surface)]',
        ].join(' ');

        const primaryBtnClass = [
          'dg-btn dg-btn-lg w-full whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
          plan.primaryAction?.confirmed
            ? 'bg-[var(--success-text)] text-white border border-transparent'
            : isHighlighted || isSingle
            ? 'dg-btn-primary'
            : 'dg-btn-secondary',
        ].join(' ');

        return (
          <article key={plan.id} className={cardClass}>
            {/* Top pricing & CTA area */}
            <div className={topSectionClass}>
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[17px] sm:text-[18px] font-semibold text-[var(--text-primary)] tracking-[-0.01em] leading-snug">
                    {plan.name}
                  </h3>
                  {plan.badge && (
                    <span className={badgeClass}>{plan.badge}</span>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="text-[36px] sm:text-[42px] font-semibold text-[var(--text-primary)] tracking-[-0.025em] leading-none tabular-nums">
                    {plan.price}
                  </span>
                  {plan.periodSuffix && (
                    <span className="text-[14px] text-[var(--text-muted)] tabular-nums">
                      {plan.periodSuffix}
                    </span>
                  )}
                </div>

                <p className="mt-3 text-[13px] sm:text-[14px] text-[var(--text-secondary)] leading-relaxed">
                  {plan.description}
                </p>

                {plan.metaContent && (
                  <div className="mt-3">{plan.metaContent}</div>
                )}
              </div>

              {(plan.primaryAction || plan.secondaryAction || plan.footerNote) && (
                <div className="mt-6 space-y-2.5">
                  {plan.primaryAction && (
                    <button
                      id={plan.primaryAction.id}
                      type="button"
                      onClick={plan.primaryAction.onClick}
                      disabled={plan.primaryAction.disabled || plan.primaryAction.loading}
                      className={primaryBtnClass}
                    >
                      {plan.primaryAction.loading ? (
                        <>
                          <span
                            className={`w-4 h-4 border-2 border-t-transparent rounded-full animate-spin shrink-0 ${
                              isHighlighted || isSingle || plan.primaryAction.confirmed
                                ? 'border-white'
                                : 'border-[var(--accent)]'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="truncate">
                            {plan.primaryAction.loadingLabel || plan.primaryAction.label}
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="tabular-nums truncate">{plan.primaryAction.label}</span>
                          {plan.primaryAction.icon}
                        </>
                      )}
                    </button>
                  )}

                  {plan.secondaryAction && (
                    <button
                      id={plan.secondaryAction.id}
                      type="button"
                      onClick={plan.secondaryAction.onClick}
                      disabled={plan.secondaryAction.disabled}
                      className={`dg-btn dg-btn-lg dg-btn-secondary w-full whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                        plan.secondaryAction.danger
                          ? 'hover:text-[var(--danger-text)] hover:border-[var(--danger-border)]'
                          : ''
                      }`}
                    >
                      <span>{plan.secondaryAction.label}</span>
                    </button>
                  )}

                  {plan.footerNote && (
                    <p className="text-center text-[12px] text-[var(--text-muted)] pt-1">
                      {plan.footerNote}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Features checklist area */}
            <div className="p-6 sm:p-7 bg-[var(--bg-surface)]">
              <p className="text-[13px] font-medium text-[var(--text-primary)] mb-3.5">
                {plan.featuresLabel || "What's included"}
              </p>
              <ul className="space-y-2.5">
                {plan.features.map((feature) => (
                  <li
                    key={feature}
                    className="flex items-start gap-2.5 text-[13px] sm:text-[14px] text-[var(--text-secondary)] leading-snug"
                  >
                    <Check
                      className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        );
      })}
    </div>
  );
};
