export const PAYWALL_EVENT = 'focustime:paywall';

export interface PaywallDetail {
  message?: string;
  resource?: string;
}

/** Dispara o modal global de paywall (qualquer ação bloqueada por excesso de plano). */
export function notifyPaywall(detail: PaywallDetail = {}) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<PaywallDetail>(PAYWALL_EVENT, { detail }));
}
