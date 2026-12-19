import React, { useState } from 'react';
import { X, ArrowRight, ShieldCheck } from 'lucide-react';
import { useRouter } from '../contexts/RouterContext';
import { useAuth } from '../contexts/AuthContext';

interface StartFreeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const StartFreeModal: React.FC<StartFreeModalProps> = ({ isOpen, onClose }) => {
  const { navigate } = useRouter();
  const { user } = useAuth();

  const [email, setEmail] = useState('');
  const [handle, setHandle] = useState('');
  const [primaryPlatform, setPrimaryPlatform] = useState('Instagram');
  const [preferredCycle, setPreferredCycle] = useState<'monthly' | 'yearly'>(() => {
    try {
      return localStorage.getItem('dealguard_preferred_cycle') === 'yearly' ? 'yearly' : 'monthly';
    } catch {
      return 'monthly';
    }
  });

  const modalPanelRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!isOpen) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const firstInput = modalPanelRef.current?.querySelector<HTMLElement>(
      'input:not([disabled]), button:not([disabled])'
    );
    firstInput?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key === 'Tab' && modalPanelRef.current) {
        const focusable = modalPanelRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      prevFocus?.focus?.();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      localStorage.setItem('dealguard_preferred_cycle', preferredCycle);
      if (email.trim()) {
        localStorage.setItem('dealguard_prefill_email', email.trim());
      }
    } catch {}

    onClose();
    if (!user) {
      navigate('/signup');
    } else {
      navigate('/activate');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="start-free-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center sm:p-4 bg-black/40"
      onClick={onClose}
    >
      <div
        ref={modalPanelRef}
        className="dg-modal-panel w-full sm:max-w-md h-[100dvh] sm:h-auto sm:rounded-2xl bg-[var(--bg-surface)] border border-[var(--border)] p-6 sm:p-7 relative text-left overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 w-9 h-9 inline-flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-raised)] transition-colors cursor-pointer"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        <div>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-7 h-7 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center text-[var(--accent)]">
              <ShieldCheck className="w-4 h-4" strokeWidth={2} />
            </div>
            <span className="text-[13px] font-semibold text-[var(--text-primary)]">
              DealGuard Pro
            </span>
          </div>

          <h3
            id="start-free-modal-title"
            className="text-[20px] font-semibold text-[var(--text-primary)] tracking-[-0.015em] leading-snug"
          >
            Start your cardless 7-day trial.
          </h3>
          <p className="text-[14px] text-[var(--text-muted)] mt-1.5 mb-6 leading-relaxed">
            Track brand deals, invoice deadlines, follow-up drafts, and license expirations. ₹0 today and zero auto-charge.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="start-free-email" className="dg-label mb-1.5">
                Email address
              </label>
              <input
                id="start-free-email"
                type="email"
                required
                placeholder="creator@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="dg-input"
              />
            </div>

            <div>
              <label htmlFor="start-free-handle" className="dg-label mb-1.5">
                Social handle or channel
              </label>
              <input
                id="start-free-handle"
                type="text"
                placeholder="@yourhandle"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                className="dg-input"
              />
            </div>

            <div>
              <span id="start-free-platform-label" className="dg-label mb-1.5">
                Primary platform
              </span>
              <div role="group" aria-labelledby="start-free-platform-label" className="grid grid-cols-4 gap-2">
                {['Instagram', 'YouTube', 'TikTok', 'UGC'].map((platform) => (
                  <button
                    key={platform}
                    type="button"
                    aria-pressed={primaryPlatform === platform}
                    onClick={() => setPrimaryPlatform(platform)}
                    className={`h-9 text-[13px] rounded-lg border transition-colors cursor-pointer ${
                      primaryPlatform === platform
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)] font-semibold'
                        : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {platform}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span id="start-free-cycle-label" className="dg-label mb-1.5">
                Plan preference (only if you upgrade after trial)
              </span>
              <div role="group" aria-labelledby="start-free-cycle-label" className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  aria-pressed={preferredCycle === 'monthly'}
                  onClick={() => setPreferredCycle('monthly')}
                  className={`p-3 text-[13px] rounded-lg border text-left transition-colors cursor-pointer ${
                    preferredCycle === 'monthly'
                      ? 'bg-[var(--accent-soft)] text-[var(--text-primary)] border-[var(--accent-border)] font-medium'
                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <span className="block font-medium">Monthly</span>
                  <span className="text-[12px] text-[var(--text-muted)] tabular-nums">
                    ₹399 / month
                  </span>
                </button>
                <button
                  type="button"
                  aria-pressed={preferredCycle === 'yearly'}
                  onClick={() => setPreferredCycle('yearly')}
                  className={`p-3 text-[13px] rounded-lg border text-left transition-colors cursor-pointer ${
                    preferredCycle === 'yearly'
                      ? 'bg-[var(--accent-soft)] text-[var(--text-primary)] border-[var(--accent-border)] font-medium'
                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <span className="flex items-center justify-between gap-1 font-medium">
                    <span>Annual</span>
                    <span className="dg-badge dg-badge-success tabular-nums">-25%</span>
                  </span>
                  <span className="text-[12px] text-[var(--text-muted)] tabular-nums">
                    ₹3,599 / year
                  </span>
                </button>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="dg-btn dg-btn-primary w-full"
              >
                <span>Continue to 7-day free trial</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-center gap-3 text-[12px] text-[var(--text-muted)] pt-1">
              <span>No credit card</span>
              <span>·</span>
              <span>Zero auto-charge</span>
              <span>·</span>
              <span>Export anytime</span>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
