declare global {
  interface Window {
    Razorpay?: any;
  }
}

/**
 * Loads the Razorpay standard checkout script dynamically.
 */
export function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      console.error('Failed to load Razorpay Checkout SDK.');
      resolve(false);
    };
    document.body.appendChild(script);
  });
}

export interface RazorpayCheckoutResult {
  paymentId: string;
  subscriptionId: string;
  signature: string;
}

export interface OpenCheckoutParams {
  keyId: string;
  subscriptionId: string;
  planName?: string;
  userEmail?: string;
  userName?: string;
}

/**
 * Opens the Razorpay Checkout modal for subscription authorization and recurring mandate setup.
 * Features an immediate dark/minimal loading indicator ("Loading secure payment... Connecting to Razorpay...")
 * and a 15-second timeout handler with clean Retry and Close actions if Razorpay takes too long to appear.
 */
export async function openRazorpayCheckout(
  params: OpenCheckoutParams
): Promise<RazorpayCheckoutResult> {
  // Inject clean loading overlay while Razorpay script or modal initializes
  let overlayEl: HTMLDivElement | null = null;
  let timeoutTimer: any = null;
  let observer: MutationObserver | null = null;

  const removeOverlay = () => {
    if (timeoutTimer) {
      clearTimeout(timeoutTimer);
      timeoutTimer = null;
    }
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    if (overlayEl && overlayEl.parentNode) {
      overlayEl.parentNode.removeChild(overlayEl);
      overlayEl = null;
    }
  };

  return new Promise(async (resolve, reject) => {
    const isLight = typeof document !== 'undefined' && document.documentElement.classList.contains('light');
    const c = isLight
      ? {
          backdrop: 'rgba(15, 23, 42, 0.45)',
          cardBg: '#ffffff',
          cardBorder: 'rgba(15, 23, 42, 0.12)',
          shadow: '0 25px 50px -12px rgba(15, 23, 42, 0.18)',
          text: '#18181b',
          heading: '#09090b',
          muted: '#52525b',
          subtle: '#71717a',
          iconBg: '#f4f4f5',
          iconBorder: 'rgba(15, 23, 42, 0.1)',
          divider: 'rgba(15, 23, 42, 0.08)',
          spinner: '#18181b',
          primaryBg: '#18181b',
          primaryText: '#ffffff',
          secondaryBg: '#f4f4f5',
          secondaryText: '#18181b',
          warnText: '#b45309',
          errText: '#be123c',
        }
      : {
          backdrop: 'rgba(0, 0, 0, 0.75)',
          cardBg: '#0e1017',
          cardBorder: 'rgba(255, 255, 255, 0.12)',
          shadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
          text: '#e4e4e7',
          heading: '#ffffff',
          muted: '#a1a1aa',
          subtle: '#71717a',
          iconBg: '#27272a',
          iconBorder: 'rgba(255, 255, 255, 0.1)',
          divider: 'rgba(255, 255, 255, 0.06)',
          spinner: '#ffffff',
          primaryBg: '#ffffff',
          primaryText: '#090a0d',
          secondaryBg: 'rgba(255, 255, 255, 0.08)',
          secondaryText: '#d4d4d8',
          warnText: '#fbbf24',
          errText: '#fb7185',
        };

    // 1. Create and display immediate themed loading overlay
    overlayEl = document.createElement('div');
    overlayEl.id = 'dealguard-razorpay-loading-overlay';
    overlayEl.style.cssText =
      `position: fixed; inset: 0; z-index: 99999; display: flex; align-items: center; justify-content: center; background: ${c.backdrop}; backdrop-filter: blur(4px); padding: 16px; font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;`;

    const renderLoadingState = () => {
      if (!overlayEl) return;
      overlayEl.innerHTML = `
        <div style="width: 100%; max-width: 360px; background: ${c.cardBg}; border: 1px solid ${c.cardBorder}; border-radius: 12px; padding: 24px; box-shadow: ${c.shadow}; position: relative; text-align: left; color: ${c.text};">
          <button id="dealguard-rzp-close-btn" style="position: absolute; top: 14px; right: 14px; background: transparent; border: none; color: ${c.muted}; cursor: pointer; padding: 4px; font-size: 16px; line-height: 1;">✕</button>
          <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 16px;">
            <div style="width: 24px; height: 24px; border-radius: 6px; background: ${c.iconBg}; border: 1px solid ${c.iconBorder}; display: flex; align-items: center; justify-content: center; color: ${c.text}; font-size: 11px; font-weight: bold;">🛡️</div>
            <span style="font-weight: 600; font-size: 14px; letter-spacing: -0.02em; color: ${c.heading};">DealGuard</span>
          </div>
          <div style="display: flex; align-items: flex-start; gap: 12px;">
            <div style="width: 20px; height: 20px; border: 2px solid ${c.spinner}; border-top-color: transparent; border-radius: 50%; animation: dealguard-spin 0.8s linear infinite; flex-shrink: 0; margin-top: 2px;"></div>
            <div>
              <div style="font-size: 14px; font-weight: 600; color: ${c.heading};">Loading secure payment...</div>
              <div style="font-size: 12px; color: ${c.muted}; margin-top: 4px; line-height: 1.4;">Connecting to Razorpay...</div>
            </div>
          </div>
          <div style="margin-top: 20px; padding-top: 14px; border-top: 1px solid ${c.divider}; display: flex; align-items: center; justify-content: space-between; font-size: 11px; font-family: monospace; color: ${c.subtle};">
            <span>256-bit encrypted</span>
            <span style="color: ${c.muted};">Safe checkout</span>
          </div>
        </div>
      `;

      const closeBtn = overlayEl.querySelector('#dealguard-rzp-close-btn');
      if (closeBtn) {
        closeBtn.addEventListener('click', () => {
          removeOverlay();
          reject(new Error('Payment checkout was closed.'));
        });
      }
    };

    const renderTimeoutState = () => {
      if (!overlayEl) return;
      overlayEl.innerHTML = `
        <div style="width: 100%; max-width: 360px; background: ${c.cardBg}; border: 1px solid ${c.cardBorder}; border-radius: 12px; padding: 24px; box-shadow: ${c.shadow}; position: relative; text-align: left; color: ${c.text};">
          <button id="dealguard-rzp-close-btn" style="position: absolute; top: 14px; right: 14px; background: transparent; border: none; color: ${c.muted}; cursor: pointer; padding: 4px; font-size: 16px; line-height: 1;">✕</button>
          <div style="display: flex; align-items: flex-start; gap: 12px;">
            <div style="width: 32px; height: 32px; border-radius: 8px; background: rgba(245, 158, 11, 0.15); border: 1px solid rgba(245, 158, 11, 0.3); display: flex; align-items: center; justify-content: center; color: ${c.warnText}; font-size: 15px; flex-shrink: 0;">⚠️</div>
            <div>
              <div style="font-size: 14px; font-weight: 600; color: ${c.heading};">Payment is taking longer than expected.</div>
              <div style="font-size: 12px; color: ${c.muted}; margin-top: 4px; line-height: 1.4;">Please try again. Your payment has not been completed.</div>
            </div>
          </div>
          <div style="margin-top: 20px; display: flex; gap: 10px;">
            <button id="dealguard-rzp-retry-btn" style="flex: 1; padding: 9px 14px; border-radius: 8px; font-size: 12px; font-weight: 600; background: ${c.primaryBg}; color: ${c.primaryText}; border: none; cursor: pointer;">Retry</button>
            <button id="dealguard-rzp-dismiss-btn" style="padding: 9px 16px; border-radius: 8px; font-size: 12px; font-weight: 500; background: ${c.secondaryBg}; color: ${c.secondaryText}; border: 1px solid ${c.iconBorder}; cursor: pointer;">Close</button>
          </div>
        </div>
      `;

      const retryBtn = overlayEl.querySelector('#dealguard-rzp-retry-btn');
      const dismissBtn = overlayEl.querySelector('#dealguard-rzp-dismiss-btn');
      const closeBtn = overlayEl.querySelector('#dealguard-rzp-close-btn');

      if (retryBtn) {
        retryBtn.addEventListener('click', async () => {
          renderLoadingState();
          startTimeoutTimer();
          try {
            await launchRazorpay();
          } catch (retryErr: any) {
            removeOverlay();
            reject(retryErr);
          }
        });
      }

      if (dismissBtn) {
        dismissBtn.addEventListener('click', () => {
          removeOverlay();
          reject(new Error('Payment checkout was closed.'));
        });
      }

      if (closeBtn) {
        closeBtn.addEventListener('click', () => {
          removeOverlay();
          reject(new Error('Payment checkout was closed.'));
        });
      }
    };

    const renderErrorState = (msg?: string) => {
      if (!overlayEl) return;
      overlayEl.innerHTML = `
        <div style="width: 100%; max-width: 360px; background: ${c.cardBg}; border: 1px solid ${c.cardBorder}; border-radius: 12px; padding: 24px; box-shadow: ${c.shadow}; position: relative; text-align: left; color: ${c.text};">
          <button id="dealguard-rzp-close-btn" style="position: absolute; top: 14px; right: 14px; background: transparent; border: none; color: ${c.muted}; cursor: pointer; padding: 4px; font-size: 16px; line-height: 1;">✕</button>
          <div style="display: flex; align-items: flex-start; gap: 12px;">
            <div style="width: 32px; height: 32px; border-radius: 8px; background: rgba(244, 63, 94, 0.15); border: 1px solid rgba(244, 63, 94, 0.3); display: flex; align-items: center; justify-content: center; color: ${c.errText}; font-size: 15px; flex-shrink: 0;">✕</div>
            <div>
              <div style="font-size: 14px; font-weight: 600; color: ${c.heading};">Unable to load payment checkout.</div>
              <div id="dealguard-rzp-error-msg" style="font-size: 12px; color: ${c.muted}; margin-top: 4px; line-height: 1.4;"></div>
            </div>
          </div>
          <div style="margin-top: 20px; display: flex; gap: 10px;">
            <button id="dealguard-rzp-retry-btn" style="flex: 1; padding: 9px 14px; border-radius: 8px; font-size: 12px; font-weight: 600; background: ${c.primaryBg}; color: ${c.primaryText}; border: none; cursor: pointer;">Retry</button>
            <button id="dealguard-rzp-dismiss-btn" style="padding: 9px 16px; border-radius: 8px; font-size: 12px; font-weight: 500; background: ${c.secondaryBg}; color: ${c.secondaryText}; border: 1px solid ${c.iconBorder}; cursor: pointer;">Close</button>
          </div>
        </div>
      `;

      const errMsgEl = overlayEl.querySelector('#dealguard-rzp-error-msg');
      if (errMsgEl) {
        errMsgEl.textContent = msg || 'Please check your connection and try again.';
      }

      const retryBtn = overlayEl.querySelector('#dealguard-rzp-retry-btn');
      const dismissBtn = overlayEl.querySelector('#dealguard-rzp-dismiss-btn');
      const closeBtn = overlayEl.querySelector('#dealguard-rzp-close-btn');

      if (retryBtn) {
        retryBtn.addEventListener('click', async () => {
          renderLoadingState();
          startTimeoutTimer();
          try {
            await launchRazorpay();
          } catch (retryErr: any) {
            removeOverlay();
            reject(retryErr);
          }
        });
      }

      if (dismissBtn) {
        dismissBtn.addEventListener('click', () => {
          removeOverlay();
          reject(new Error('Payment checkout was closed.'));
        });
      }

      if (closeBtn) {
        closeBtn.addEventListener('click', () => {
          removeOverlay();
          reject(new Error('Payment checkout was closed.'));
        });
      }
    };

    const startTimeoutTimer = () => {
      if (timeoutTimer) clearTimeout(timeoutTimer);
      timeoutTimer = setTimeout(() => {
        renderTimeoutState();
      }, 15000); // 15-second timeout requirement
    };

    // Inject CSS keyframes for smooth spinner animation if not already injected
    if (!document.getElementById('dealguard-spin-style')) {
      const style = document.createElement('style');
      style.id = 'dealguard-spin-style';
      style.textContent = '@keyframes dealguard-spin { to { transform: rotate(360deg); } }';
      document.head.appendChild(style);
    }

    renderLoadingState();
    document.body.appendChild(overlayEl);
    startTimeoutTimer();

    // Watch for Razorpay iframe rendering in the DOM:
    // As soon as Razorpay's checkout modal iframe appears and is rendered, remove our loading placeholder
    observer = new MutationObserver(() => {
      const rzpContainer =
        document.querySelector('.razorpay-container') ||
        document.querySelector('iframe.razorpay-checkout-frame');
      if (rzpContainer) {
        removeOverlay();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });

    const launchRazorpay = async () => {
      if (!params.keyId || !params.subscriptionId) {
        removeOverlay();
        reject(new Error('Subscription checkout parameters are incomplete. Please try again.'));
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        renderErrorState('Please check your connection and try again.');
        return;
      }

      let lastPaymentFailureReason: string | null = null;
      let settled = false;

      const options = {
        key: params.keyId,
        subscription_id: params.subscriptionId,
        name: 'DealGuard',
        description: params.planName
          ? `${params.planName} — Secure Subscription`
          : 'DealGuard Pro Subscription',
        image: '/favicon.png',
        handler: function (response: any) {
          if (settled) return;
          settled = true;
          removeOverlay();
          if (!response.razorpay_payment_id || !response.razorpay_signature) {
            reject(new Error('Incomplete authorization response from Razorpay.'));
            return;
          }

          resolve({
            paymentId: response.razorpay_payment_id,
            subscriptionId: response.razorpay_subscription_id || params.subscriptionId,
            signature: response.razorpay_signature,
          });
        },
        prefill: {
          name: params.userName || '',
          email: params.userEmail || '',
        },
        theme: {
          color: '#090a0d',
        },
        modal: {
          ondismiss: function () {
            if (settled) return;
            settled = true;
            removeOverlay();
            if (lastPaymentFailureReason) {
              reject(new Error(lastPaymentFailureReason));
              return;
            }
            reject(new Error('Subscription authorization was cancelled by user.'));
          },
        },
      };

      try {
        const rzp = new window.Razorpay(options);
        if (typeof rzp?.on === 'function') {
          rzp.on('payment.failed', (resp: any) => {
            const desc = resp?.error?.description || resp?.error?.reason;
            if (typeof desc === 'string' && desc.trim()) {
              lastPaymentFailureReason = desc.trim();
            }
          });
        }
        rzp.open();
      } catch (err: any) {
        console.error('Razorpay open invocation error:', err);
        renderErrorState();
      }
    };

    try {
      await launchRazorpay();
    } catch (launchErr: any) {
      removeOverlay();
      reject(launchErr);
    }
  });
}
