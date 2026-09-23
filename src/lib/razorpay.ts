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
 */
export async function openRazorpayCheckout(
  params: OpenCheckoutParams
): Promise<RazorpayCheckoutResult> {
  const loaded = await loadRazorpayScript();
  if (!loaded || !window.Razorpay) {
    throw new Error('Could not load Razorpay payment gateway. Please check your internet connection.');
  }

  return new Promise((resolve, reject) => {
    const options = {
      key: params.keyId,
      subscription_id: params.subscriptionId,
      name: 'DealGuard',
      description: 'DealGuard Pro — 7-Day Free Trial, then ₹399/month',
      image: '/favicon.png',
      handler: function (response: any) {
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
          reject(new Error('Subscription authorization was cancelled by user.'));
        },
      },
    };

    try {
      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      reject(err);
    }
  });
}
