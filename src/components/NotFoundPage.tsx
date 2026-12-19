import React from 'react';
import { Home, ArrowLeft, Compass } from 'lucide-react';
import { useRouter } from '../contexts/RouterContext';

interface NotFoundPageProps {
  inAppShell?: boolean;
}

export const NotFoundPage: React.FC<NotFoundPageProps> = ({ inAppShell = false }) => {
  const { navigate } = useRouter();

  return (
    <div
      className={`${
        inAppShell ? 'min-h-[60vh]' : 'min-h-screen'
      } bg-[var(--bg-page)] text-[var(--text-primary)] flex items-center justify-center p-6`}
    >
      <div className="dg-card w-full max-w-md p-6 sm:p-8 text-center space-y-5">
        <div className="w-11 h-11 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent)] flex items-center justify-center mx-auto">
          <Compass className="w-5 h-5" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <p className="text-[13px] font-medium text-[var(--accent)] tabular-nums">404</p>
          <h1 className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
            Page not found
          </h1>
          <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed">
            The page you are looking for does not exist or may have been moved.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => navigate(inAppShell ? '/app' : '/')}
            className="dg-btn dg-btn-primary w-full sm:w-auto"
          >
            <Home className="w-4 h-4" aria-hidden="true" />
            <span>{inAppShell ? 'Back to overview' : 'Go home'}</span>
          </button>
          <button
            type="button"
            onClick={() => window.history.back()}
            className="dg-btn dg-btn-secondary w-full sm:w-auto"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Go back</span>
          </button>
        </div>
      </div>
    </div>
  );
};
