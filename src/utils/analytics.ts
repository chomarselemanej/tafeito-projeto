/**
 * Google Analytics 4 — só carrega se (1) existir VITE_GA_ID e (2) o visitante
 * tiver aceitado as estatísticas no banner de cookies.
 */
const CONSENT_STORAGE_KEY = 'tafeito_cookie_consent_v1';
const GA_ID = (import.meta.env.VITE_GA_ID as string | undefined)?.trim() ?? '';

let loaded = false;

export function hasAnalyticsConsent(): boolean {
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    return raw ? JSON.parse(raw).level === 'all' : false;
  } catch {
    return false;
  }
}

export function enableAnalytics(): void {
  if (loaded || !/^G-[A-Z0-9]{4,}$/.test(GA_ID)) return;
  loaded = true;
  const w = window as unknown as { dataLayer: unknown[]; gtag: (...a: unknown[]) => void };
  w.dataLayer = w.dataLayer || [];
  w.gtag = function () {
    // eslint-disable-next-line prefer-rest-params
    w.dataLayer.push(arguments);
  };
  w.gtag('js', new Date());
  w.gtag('config', GA_ID, {
    anonymize_ip: true,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(s);
}

export function initAnalytics(): void {
  if (hasAnalyticsConsent()) enableAnalytics();
}
