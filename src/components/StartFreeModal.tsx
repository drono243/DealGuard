import React, { useState } from 'react';
import { X, Check, ArrowRight, ShieldCheck, Sparkles } from 'lucide-react';

interface StartFreeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const StartFreeModal: React.FC<StartFreeModalProps> = ({ isOpen, onClose }) => {
  const [email, setEmail] = useState('');
  const [handle, setHandle] = useState('');
  const [primaryPlatform, setPrimaryPlatform] = useState('Instagram');
  const [submitted, setSubmitted] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setSubmitted(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm transition-opacity"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl bg-[#0f1118] border border-white/[0.12] p-6 sm:p-7 shadow-2xl relative text-left"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-200 transition-colors p-1"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        {submitted ? (
          <div className="py-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
              <Check className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-semibold text-white">
              Welcome to DealGuard
            </h3>
            <p className="text-sm text-zinc-400 max-w-xs mx-auto leading-relaxed">
              We've created your workspace for <span className="text-white font-mono">{email}</span>. Check your inbox for your secure sign-in magic link.
            </p>
            <div className="pt-3">
              <button
                onClick={onClose}
                className="px-5 py-2.5 rounded-lg bg-zinc-800 text-zinc-200 hover:bg-zinc-700 text-xs font-medium transition-colors"
              >
                Back to overview
              </button>
            </div>
          </div>
        ) : (
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="w-5 h-5 rounded bg-zinc-800 flex items-center justify-center text-zinc-300">
                <ShieldCheck className="w-3 h-3" />
              </div>
              <span className="text-xs font-semibold text-zinc-300">
                DealGuard Early Access
              </span>
            </div>

            <h3 className="text-xl font-semibold text-white tracking-tight">
              Start your 14-day free trial.
            </h3>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1 mb-5">
              Track outstanding brand deals, invoice deadlines, and license expirations in one calm dashboard.
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5 font-mono">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  placeholder="creator@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-900 border border-white/[0.08] text-sm text-white placeholder-zinc-400 focus:outline-none focus:border-zinc-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5 font-mono">
                  Social Handle / Channel
                </label>
                <input
                  type="text"
                  placeholder="@yourhandle"
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-900 border border-white/[0.08] text-sm text-white placeholder-zinc-400 focus:outline-none focus:border-zinc-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5 font-mono">
                  Primary Platform
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {['Instagram', 'YouTube', 'TikTok', 'UGC'].map((platform) => (
                    <button
                      key={platform}
                      type="button"
                      onClick={() => setPrimaryPlatform(platform)}
                      className={`py-1.5 text-xs rounded border transition-colors ${
                        primaryPlatform === platform
                          ? 'bg-zinc-800 text-white border-white/[0.2] font-medium'
                          : 'bg-zinc-900/60 text-zinc-400 border-white/[0.05] hover:text-zinc-200'
                      }`}
                    >
                      {platform}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-sm font-medium text-zinc-950 bg-white hover:bg-zinc-200 transition-colors shadow-md active:scale-[0.99]"
                >
                  <span>Create Free Account</span>
                  <ArrowRight className="w-4 h-4 text-zinc-950" />
                </button>
              </div>

              <div className="flex items-center justify-center gap-4 text-[11px] text-zinc-400 font-mono pt-1">
                <span>No credit card required</span>
                <span>•</span>
                <span>₹399/mo after trial</span>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
