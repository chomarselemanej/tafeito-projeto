import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { enableAnalytics } from '../utils/analytics';

interface CookieConsentBannerProps {
  onOpenPrivacy: () => void;
}

const CONSENT_STORAGE_KEY = 'tafeito_cookie_consent_v1';

export const CookieConsentBanner: React.FC<CookieConsentBannerProps> = ({ onOpenPrivacy }) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CONSENT_STORAGE_KEY);
      if (!saved) setVisible(true);
    } catch {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  const handleAccept = (level: 'essential' | 'all') => {
    try {
      window.localStorage.setItem(
        CONSENT_STORAGE_KEY,
        JSON.stringify({ level, acceptedAt: new Date().toISOString() })
      );
    } catch {
      // ignore storage errors
    }
    if (level === 'all') enableAnalytics();
    setVisible(false);
  };

  return (
    <aside
      aria-label="Consentimento de cookies e privacidade"
      className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl sm:p-5"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#0052cc]" aria-hidden="true" />
          <div className="text-xs leading-relaxed text-slate-600">
            <p className="font-bold text-slate-900">Privacidade &amp; Cookies</p>
            <p className="mt-0.5">
              A <strong>TáFeito</strong> usa cookies essenciais para a sua sessão e segurança. Se
              aceitar, usamos também o Google Analytics para estatísticas de visitas, sem
              publicidade e sem perfis de anúncios.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Política de Privacidade
          </button>
          <button
            type="button"
            onClick={() => handleAccept('essential')}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Só essenciais
          </button>
          <button
            type="button"
            onClick={() => handleAccept('all')}
            className="rounded-lg bg-[#0052cc] px-4 py-2 text-xs font-bold text-white hover:bg-[#003e9c]"
          >
            Aceitar estatísticas
          </button>
        </div>
      </div>
    </aside>
  );
};
