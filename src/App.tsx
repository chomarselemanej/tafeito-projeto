import React, { useEffect, useMemo, useState } from 'react';
import Logo from './components/Logo';
import {
  BadgeCheck,
  ChevronDown,
  Crosshair,
  LogIn,
  LogOut,
  MapPin,
  Navigation,
  Search,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { getAccessToken, onAuthChange, signInWithGoogle, signOutApp, type AppUser } from './supabase';
import {
  createApplicationInDb,
  createLeadInDb,
  createReviewInDb,
  createVacancyInDb,
  ensureUserRecords,
  reportLeadSpamInDb,
  subscribeUserPrivateAndLedger,
  toggleVacancyStatusInDb,
  unlockLeadInDb,
  updateApplicationStatusInDb,
  updateUserAvailabilityInDb,
  updateUserProfileInDb,
  uploadBiInDb,
} from './services/supabaseSync';
import { AdminConsoleModal } from './components/AdminConsoleModal';
import { EmpresaDashboard } from './components/EmpresaDashboard';
import { CookieConsentBanner } from './components/CookieConsentBanner';
import { LegalSupportModal, type LegalSupportSection } from './components/LegalSupportModal';
import { ModoProfissionalView, type AvailabilityMode } from './components/ModoProfissionalView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { QuoteModal, type PrefillLocationData } from './components/QuoteModal';
import { TopupModal } from './components/TopupModal';
import {
  AVERAGE_PRICES,
  CLIENT_RECOMMENDATIONS,
  COIN_PACKAGES,
  FAQ_ITEMS,
  INITIAL_PERSISTED_STATE,
  MEGA_CATEGORIES,
  MOZ_CITIES,
  QUICK_SUGGESTIONS,
} from './data/dajeitoData';
import type {
  ApplicationStatus,
  BusinessConfig,
  CoinTransaction,
  CompanyJobVacancy,
  JobApplication,
  KycStatus,
  IdDocumentType,
  LeadItem,
  LeadReview,
  TafeitoPersistedState,
  WalletTransaction,
} from './types/dajeito';

type ActiveView = 'client' | 'profissional' | 'empresa';

export default function App() {
  const [view, setView] = useState<ActiveView>('client');
  const [state, setState] = useState<TafeitoPersistedState>(INITIAL_PERSISTED_STATE);

  const [heroService, setHeroService] = useState('');
  const [heroCity, setHeroCity] = useState('Maputo Cidade');
  const [heroLocationData, setHeroLocationData] = useState<PrefillLocationData | undefined>(undefined);
  const [heroGpsLoading, setHeroGpsLoading] = useState(false);

  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [quotePrefillService, setQuotePrefillService] = useState('');
  const [quotePrefillCity, setQuotePrefillCity] = useState('Maputo Cidade');

  const [topupModalOpen, setTopupModalOpen] = useState(false);
  const [topupInitialAmount, setTopupInitialAmount] = useState(500);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [openFaqId, setOpenFaqId] = useState<string | null>('faq-comissao');
  const [legalSection, setLegalSection] = useState<LegalSupportSection | null>(null);
  const [clientRating, setClientRating] = useState(5);
  const [clientComment, setClientComment] = useState('');
  const [activeMegaCatId, setActiveMegaCatId] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AppUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);

  const isAdminUser = Boolean(
    authUser?.emailVerified &&
      authUser.email?.toLowerCase() === 'chomarselemanej@gmail.com'
  );

  useEffect(() => {
    const unsubAuth = onAuthChange((user) => {
      setAuthUser(user);
      setAuthReady(true);
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!authReady || !authUser) return;
    let active = true;
    let unsubCloud: (() => void) | undefined;

    void ensureUserRecords(authUser)
      .then((boot) => {
        if (!active) return;
        const nameParts = boot.displayName.split(/\s+/);
        setState((prev) => ({
          ...prev,
          kycStatus: boot.kycStatus,
          availability: boot.availability,
          walletBalanceMzn: boot.walletBalanceMzn,
          coinsBalance: boot.coinsBalance,
          idDocumentUrl: boot.idDocumentUrl || prev.idDocumentUrl,
          idDocumentType: boot.idDocumentType,
          idDocumentNumber: boot.idDocumentNumber || prev.idDocumentNumber,
          profile: {
            ...prev.profile,
            firstName: nameParts[0] || prev.profile.firstName,
            lastName: nameParts.slice(1).join(' ') || prev.profile.lastName,
            email: boot.email || prev.profile.email,
            proBio: boot.proBio || prev.profile.proBio,
          },
        }));

        unsubCloud = subscribeUserPrivateAndLedger(authUser.uid, {
          onAccountUpdate: (patch) => {
            if (!active) return;
            setState((prev) => {
              const parts = patch.displayName ? patch.displayName.split(/\s+/) : null;
              return {
                ...prev,
                ...(patch.kycStatus ? { kycStatus: patch.kycStatus } : {}),
                ...(patch.availability ? { availability: patch.availability } : {}),
                ...(typeof patch.walletBalanceMzn === 'number'
                  ? { walletBalanceMzn: patch.walletBalanceMzn }
                  : {}),
                ...(typeof patch.coinsBalance === 'number'
                  ? { coinsBalance: patch.coinsBalance }
                  : {}),
                ...(patch.idDocumentUrl !== undefined
                  ? { idDocumentUrl: patch.idDocumentUrl || prev.idDocumentUrl }
                  : {}),
                ...(patch.idDocumentType ? { idDocumentType: patch.idDocumentType } : {}),
                ...(patch.idDocumentNumber !== undefined
                  ? { idDocumentNumber: patch.idDocumentNumber || prev.idDocumentNumber }
                  : {}),
                profile: {
                  ...prev.profile,
                  ...(parts
                    ? {
                        firstName: parts[0] || prev.profile.firstName,
                        lastName: parts.slice(1).join(' ') || prev.profile.lastName,
                      }
                    : {}),
                  ...(patch.email ? { email: patch.email } : {}),
                  ...(patch.proBio ? { proBio: patch.proBio } : {}),
                },
              };
            });
          },
          onTransactionsUpdate: (wTxs, cTxs) => {
            if (!active) return;
            if (wTxs.length === 0 && cTxs.length === 0) return;
            setState((prev) => ({
              ...prev,
              ...(wTxs.length > 0 ? { walletTransactions: wTxs } : {}),
              ...(cTxs.length > 0 ? { coinTransactions: cTxs } : {}),
            }));
          },
          onLeadsUpdate: (cloudLeads) => {
            if (!active || cloudLeads.length === 0) return;
            setState((prev) => {
              const prevById = new Map(prev.leads.map((l) => [l.id, l]));
              const mergedCloud = cloudLeads.map((cl) => {
                const existingLead = prevById.get(cl.id);
                if (!existingLead) return cl;
                return {
                  ...cl,
                  unlocked: existingLead.unlocked || cl.unlocked,
                  clientName: existingLead.unlocked ? existingLead.clientName : cl.clientName,
                  phone: existingLead.unlocked ? existingLead.phone : cl.phone,
                  unlockedByNames:
                    existingLead.unlockedByNames && existingLead.unlockedByNames.length > 0
                      ? existingLead.unlockedByNames
                      : cl.unlockedByNames,
                };
              });
              const cloudIds = new Set(cloudLeads.map((l) => l.id));
              const remainingLocal = prev.leads.filter((l) => !cloudIds.has(l.id));
              return {
                ...prev,
                leads: [...mergedCloud, ...remainingLocal],
              };
            });
          },
        });
      })
      .catch(() => {
        // Error surfaced by handleDbError / ErrorBoundary if permission error
      });

    return () => {
      active = false;
      unsubCloud?.();
    };
  }, [authReady, authUser]);

  useEffect(() => {
    let active = true;
    fetch('/api/state')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: TafeitoPersistedState | null) => {
        if (active && data) {
          setState(data);
        }
      })
      .catch(() => {
        // Offline / initial fallback
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isAdminRoute =
      window.location.pathname === '/admin' ||
      new URLSearchParams(window.location.search).get('admin') === '1';
    if (isAdminRoute && isAdminUser) {
      setAdminModalOpen(true);
    }
  }, [isAdminUser]);

  useEffect(() => {
    if (view !== 'profissional' && view !== 'empresa') return;
    const timer = window.setInterval(() => {
      fetch('/api/state')
        .then((res) => (res.ok ? res.json() : null))
        .then((data: TafeitoPersistedState | null) => {
          if (data) {
            setState((prev) => ({
              ...prev,
              leads: data.leads,
              notifications: data.notifications ?? prev.notifications,
            }));
          }
        })
        .catch(() => {});
    }, 20000);
    return () => window.clearInterval(timer);
  }, [view]);

  const getAuthHeaders = async (includeJson = true): Promise<Record<string, string>> => {
    const headers: Record<string, string> = {
      'X-Requested-With': 'XMLHttpRequest',
    };
    if (includeJson) {
      headers['Content-Type'] = 'application/json';
    }
    try {
      const idToken = await getAccessToken();
      if (idToken) {
        headers.Authorization = `Bearer ${idToken}`;
      }
    } catch {
      // Proceed without token if unavailable
    }
    return headers;
  };

  const persistState = async (
    next: TafeitoPersistedState,
    options?: { includeIdDocumentUrl?: boolean }
  ) => {
    setState(next);
    try {
      const headers = await getAuthHeaders(true);
      const safePayload = {
        availability: next.availability,
        leads: next.leads,
        notifications: next.notifications,
        companyVacancies: next.companyVacancies,
        jobApplications: next.jobApplications,
        leadReviews: next.leadReviews,
        profile: {
          firstName: next.profile.firstName,
          lastName: next.profile.lastName,
          proBio: next.profile.proBio,
          proMatchingProvinces: next.profile.proMatchingProvinces,
          proNotificationsEnabled: next.profile.proNotificationsEnabled,
        },
        ...(options?.includeIdDocumentUrl && next.idDocumentUrl
          ? {
              idDocumentUrl: next.idDocumentUrl,
              idDocumentType: next.idDocumentType ?? 'BI',
              idDocumentNumber: next.idDocumentNumber ?? '',
            }
          : {}),
      };
      await fetch('/api/state', {
        method: 'PUT',
        headers,
        body: JSON.stringify(safePayload),
      });
    } catch {
      // ignore offline error
    }
  };

  const publicRatingStats = useMemo(() => {
    const reviews = state.leadReviews ?? [];
    if (reviews.length === 0) return { avg: 4.9, count: 0 };
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    return {
      avg: Number((sum / reviews.length).toFixed(1)),
      count: reviews.length,
    };
  }, [state.leadReviews]);

  const openQuoteModal = (prefillService = '', prefillCity = 'Maputo Cidade') => {
    setQuotePrefillService(prefillService);
    setQuotePrefillCity(prefillCity);
    setQuoteModalOpen(true);
  };

  const openTopupModal = (amount = 500) => {
    setTopupInitialAmount(amount);
    setTopupModalOpen(true);
  };

  const handleHeroDetectGps = () => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setStatusBanner('O navegador atual não suporta deteção automática por GPS.');
      return;
    }
    setHeroGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        let detected: PrefillLocationData = {
          latitude,
          longitude,
          gpsAccuracyMeters: Math.round(accuracy),
        };
        try {
          const resp = await fetch(
            `/api/location/reverse?lat=${encodeURIComponent(latitude)}&lng=${encodeURIComponent(longitude)}`
          );
          if (resp.ok) {
            const data = (await resp.json()) as {
              province?: string;
              city?: string;
              bairro?: string;
              addressSuggestion?: string;
            };
            detected = {
              ...detected,
              province: data.province,
              city: data.city,
              bairro: data.bairro,
              addressReference: data.addressSuggestion,
            };
            const matchedHero =
              MOZ_CITIES.find((c) => data.province?.includes(c) || data.city?.includes(c)) ||
              data.province ||
              heroCity;
            setHeroCity(matchedHero);
            setStatusBanner(
              `Localização GPS detetada: ${data.bairro || data.city || ''} · ${data.province || ''} (±${Math.round(accuracy)}m).`
            );
          }
        } catch {
          // Keep coordinates even if reverse API fails
        } finally {
          setHeroLocationData(detected);
          setHeroGpsLoading(false);
        }
      },
      () => {
        setHeroGpsLoading(false);
        setStatusBanner('Permita o acesso à localização no navegador ou selecione a cidade na lista.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    openQuoteModal(heroService.trim(), heroCity);
  };

  const handleSubmitLead = (newLead: LeadItem) => {
    const matchingProvinces = state.profile.proMatchingProvinces ?? [];
    const matchesPro =
      matchingProvinces.length === 0 ||
      matchingProvinces.some((p) =>
        (newLead.province || newLead.city || '').toLowerCase().includes(p.toLowerCase())
      );

    const nextNotifications = matchesPro
      ? [
          {
            id: `notif-${newLead.id}`,
            leadId: newLead.id,
            title: `Novo pedido compatível: ${newLead.service}`,
            detail: `${newLead.province || newLead.city} · ${newLead.bairro} · ${newLead.urgency} (${newLead.unlockCostCoins ?? 8} Moedas)`,
            province: newLead.province || newLead.city,
            service: newLead.service,
            read: false,
            createdAtLabel: 'Agora mesmo',
          },
          ...(state.notifications ?? []),
        ].slice(0, 60)
      : state.notifications;

    if (
      matchesPro &&
      state.profile.proNotificationsEnabled !== false &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      new Notification(`TáFeito: Novo pedido de ${newLead.service}`, {
        body: `${newLead.province || newLead.city} (${newLead.bairro}) · ${newLead.unlockCostCoins ?? 8} Moedas`,
        icon: '/pwa-192x192.png',
      });
    }

    const next: TafeitoPersistedState = {
      ...state,
      leads: [newLead, ...state.leads],
      notifications: nextNotifications,
    };
    void persistState(next);
    if (authUser) {
      void createLeadInDb(authUser.uid, newLead);
    }
  };

  const handleSaveMatchingPreferences = (
    provinces: string[],
    notificationsEnabled: boolean
  ) => {
    const next: TafeitoPersistedState = {
      ...state,
      profile: {
        ...state.profile,
        proMatchingProvinces: provinces,
        proNotificationsEnabled: notificationsEnabled,
      },
    };
    void persistState(next);
  };

  const handleMarkNotificationsRead = () => {
    const next: TafeitoPersistedState = {
      ...state,
      notifications: (state.notifications ?? []).map((n) => ({ ...n, read: true })),
    };
    void persistState(next);
  };

  const handleUnlockLead = async (leadId: string) => {
    if (state.kycStatus !== 'Verificado') {
      setStatusBanner(
        'Conta Pendente: a validação do cadastro (BI/Passaporte) é realizada pela equipa operacional TáFeito e não é autónoma.'
      );
      return;
    }

    const lead = state.leads.find((l) => l.id === leadId);
    if (!lead || lead.unlocked) return;

    const unlocksCount = lead.unlocksCount ?? 0;
    const maxUnlocks = lead.maxUnlocks ?? 3;
    if (lead.status === 'full' || unlocksCount >= maxUnlocks) {
      setStatusBanner('Esgotado: este pedido já atingiu o limite máximo de 3 profissionais.');
      return;
    }

    const costCoins = lead.unlockCostCoins ?? 8;
    if ((state.coinsBalance ?? 0) < costCoins) {
      setStatusBanner(
        `Saldo insuficiente (${state.coinsBalance ?? 0} Moedas). Precisa de ${costCoins} Moedas. Por favor compre um pacote via M-Pesa ou e-Mola.`
      );
      openTopupModal(500);
      return;
    }

    const actorName =
      view === 'profissional'
        ? `${state.profile.firstName} ${state.profile.lastName}`.trim()
        : state.businessConfig.mpesaHolderName;

    try {
      const headers = await getAuthHeaders(true);
      const res = await fetch(`/api/leads/${encodeURIComponent(leadId)}/unlock`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ actorName }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        lead?: LeadItem;
        coinsBalance?: number;
        coinTransaction?: CoinTransaction | null;
        walletTransaction?: WalletTransaction | null;
        message?: string;
      };

      if (!res.ok || !data.lead) {
        if (res.status === 402) {
          openTopupModal(500);
        }
        setStatusBanner(data.error || 'Não foi possível desbloquear este contacto.');
        return;
      }

      const unlockedLead = data.lead;
      const nextCoins = typeof data.coinsBalance === 'number' ? data.coinsBalance : state.coinsBalance;

      setState((prev) => ({
        ...prev,
        coinsBalance: nextCoins,
        coinTransactions: data.coinTransaction
          ? [data.coinTransaction, ...(prev.coinTransactions ?? [])]
          : prev.coinTransactions,
        walletTransactions: data.walletTransaction
          ? [data.walletTransaction, ...prev.walletTransactions]
          : prev.walletTransactions,
        leads: prev.leads.map((l) => (l.id === leadId ? unlockedLead : l)),
      }));

      setStatusBanner(
        data.message ||
          `Contacto de ${unlockedLead.clientName} desbloqueado por ${costCoins} Moedas! Já pode chamar no WhatsApp.`
      );

      if (authUser && data.coinTransaction) {
        void unlockLeadInDb({
          uid: authUser.uid,
          proName: actorName,
          lead: unlockedLead,
          nextCoinsBalance: nextCoins,
          coinTx: data.coinTransaction,
        });
      }
    } catch {
      setStatusBanner('Erro de ligação ao servidor ao desbloquear contacto.');
    }
  };

  const handleReportLead = (leadId: string, reason: string) => {
    const next: TafeitoPersistedState = {
      ...state,
      leads: state.leads.map((l) =>
        l.id === leadId ? { ...l, reportedSpam: true, reportReason: reason } : l
      ),
    };
    setStatusBanner(
      'Pedido denunciado como falso/spam e enviado para análise da equipa operacional TáFeito.'
    );
    void persistState(next);
    if (authUser) {
      void reportLeadSpamInDb(leadId);
    }
  };

  const handleUploadBi = (dataUrl: string, docType: IdDocumentType, docNumber: string) => {
    const updatedProfiles = (state.kycProfiles ?? []).map((p) =>
      p.isPrimaryAccount
        ? {
            ...p,
            idDocumentUrl: dataUrl,
            idDocumentType: docType,
            idDocumentNumber: docNumber,
            status: 'Pendente' as KycStatus,
          }
        : p
    );
    const next: TafeitoPersistedState = {
      ...state,
      idDocumentUrl: dataUrl,
      idDocumentType: docType,
      idDocumentNumber: docNumber,
      kycStatus: 'Pendente',
      kycProfiles: updatedProfiles,
    };
    setStatusBanner(
      `${docType === 'Passaporte' ? 'Passaporte' : 'BI'} anexado! Estado definido como Pendente para validação externa pela equipa TáFeito (não autónoma).`
    );
    void persistState(next, { includeIdDocumentUrl: true });
    if (authUser) {
      void uploadBiInDb(authUser.uid, dataUrl, docType, docNumber);
    }
  };

  const handleChangeAvailability = (nextAvailability: AvailabilityMode) => {
    const next: TafeitoPersistedState = {
      ...state,
      availability: nextAvailability,
    };
    void persistState(next);
    if (authUser) {
      void updateUserAvailabilityInDb(authUser.uid, nextAvailability);
    }
  };

  const handleSaveProProfile = (fullName: string, bio: string) => {
    const parts = fullName.trim().split(/\s+/);
    const firstName = parts[0] || state.profile.firstName;
    const lastName = parts.slice(1).join(' ') || state.profile.lastName;
    const next: TafeitoPersistedState = {
      ...state,
      profile: {
        ...state.profile,
        firstName,
        lastName,
        proBio: bio,
      },
    };
    void persistState(next);
    if (authUser) {
      void updateUserProfileInDb(authUser.uid, fullName, bio);
    }
  };

  const handleCompleteLead = (leadId: string) => {
    const next: TafeitoPersistedState = {
      ...state,
      leads: state.leads.map((l) =>
        l.id === leadId ? { ...l, status: 'completed' } : l
      ),
    };
    void persistState(next);
  };

  const handleSubmitReview = (reviewInput: Omit<LeadReview, 'id' | 'dateLabel'>) => {
    const newReview: LeadReview = {
      ...reviewInput,
      id: `lrev-${Date.now()}`,
      dateLabel: 'Agora mesmo',
    };
    const nextReviews = [newReview, ...(state.leadReviews ?? [])];
    const avg = Number(
      (nextReviews.reduce((acc, r) => acc + r.rating, 0) / nextReviews.length).toFixed(1)
    );

    const next: TafeitoPersistedState = {
      ...state,
      leadReviews: nextReviews,
      kycProfiles: (state.kycProfiles ?? []).map((p) =>
        p.isPrimaryAccount ? { ...p, ratingAvg: avg, reviewsCount: nextReviews.length } : p
      ),
      leads: state.leads.map((l) =>
        l.id === reviewInput.leadId ? { ...l, status: 'completed' } : l
      ),
    };
    void persistState(next);
    if (authUser) {
      void createReviewInDb(authUser.uid, newReview);
    }
  };

  const handleTopupSuccess = (
    newBalanceMzn: number,
    tx: WalletTransaction,
    newCoinsBalance: number,
    coinTx: CoinTransaction,
    message: string
  ) => {
    setState((prev) => ({
      ...prev,
      walletBalanceMzn: newBalanceMzn,
      walletTransactions: [tx, ...prev.walletTransactions],
      coinsBalance: newCoinsBalance,
      coinTransactions: [coinTx, ...(prev.coinTransactions ?? [])],
    }));
    setStatusBanner(message);
  };

  const handleSaveBusinessConfig = async (nextConfig: BusinessConfig) => {
    try {
      const headers = await getAuthHeaders(true);
      const res = await fetch('/api/admin/business-config', {
        method: 'PUT',
        headers,
        body: JSON.stringify(nextConfig),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        businessConfig?: BusinessConfig;
      };
      if (!res.ok || !data.businessConfig) {
        setStatusBanner(
          data.error ||
            'Acesso restrito: inicie sessão Google como administrador (chomarselemanej@gmail.com) para alterar dados oficiais.'
        );
        return;
      }
      setState((prev) => ({
        ...prev,
        businessConfig: data.businessConfig!,
      }));
      setStatusBanner('Dados empresariais oficiais atualizados com segurança.');
    } catch {
      setStatusBanner('Erro ao guardar configuração oficial.');
    }
  };

  const handlePublishVacancy = (vacancy: CompanyJobVacancy) => {
    const next: TafeitoPersistedState = {
      ...state,
      companyVacancies: [vacancy, ...(state.companyVacancies ?? [])],
    };
    void persistState(next);
    if (authUser) {
      void createVacancyInDb(authUser.uid, vacancy);
    }
  };

  const handleToggleVacancyStatus = (vacancyId: string) => {
    const current = (state.companyVacancies ?? []).find((v) => v.id === vacancyId);
    const nextStatus = current?.status === 'Aberta' ? 'Encerrada' : 'Aberta';
    const next: TafeitoPersistedState = {
      ...state,
      companyVacancies: (state.companyVacancies ?? []).map((v) =>
        v.id === vacancyId
          ? { ...v, status: nextStatus }
          : v
      ),
    };
    void persistState(next);
    if (authUser) {
      void toggleVacancyStatusInDb(vacancyId, nextStatus);
    }
  };

  const handleSubmitApplication = (application: JobApplication) => {
    const next: TafeitoPersistedState = {
      ...state,
      jobApplications: [application, ...(state.jobApplications ?? [])],
    };
    void persistState(next);
    if (authUser) {
      void createApplicationInDb(authUser.uid, application);
    }
  };

  const handleUpdateApplicationStatus = (
    applicationId: string,
    status: ApplicationStatus,
    interviewDate?: string
  ) => {
    const existingApp = (state.jobApplications ?? []).find((a) => a.id === applicationId);
    const next: TafeitoPersistedState = {
      ...state,
      jobApplications: (state.jobApplications ?? []).map((app) =>
        app.id === applicationId
          ? { ...app, status, ...(interviewDate ? { interviewDate } : {}) }
          : app
      ),
    };
    void persistState(next);
    if (authUser && existingApp) {
      void updateApplicationStatusInDb(existingApp.jobId, applicationId, status, interviewDate);
    }
  };

  const handleConfirmDeleteAccount = (identifier: string) => {
    setStatusBanner(`Pedido de eliminação de conta registado para ${identifier}.`);
  };

  const switchToProfissional = () => {
    setView('profissional');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const switchToEmpresa = () => {
    setView('empresa');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const switchToClient = () => {
    setView('client');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const latestLead = state.leads[0];
  const latestLeadUnlocks = latestLead
    ? (latestLead.unlocksCount ?? (latestLead.unlocked ? 1 : 0))
    : 0;
  const latestLeadReview = latestLead
    ? (state.leadReviews ?? []).find((r) => r.leadId === latestLead.id)
    : undefined;

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800 antialiased">
      {/* ================= HEADER / NAVEGAÇÃO ================= */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
          {/* Logótipo: TáFeito */}
          <button
            type="button"
            onClick={switchToClient}
            className="group flex items-center gap-2.5"
          >
            <Logo />
          </button>

          {/* Menu Desktop */}
          <nav className="hidden items-center gap-5 text-sm font-medium text-slate-600 lg:flex">
            <a
              href="#categorias"
              onClick={() => setView('client')}
              className="transition hover:text-[#0052cc]"
            >
              Serviços
            </a>
            <a
              href="#como-funciona"
              onClick={() => setView('client')}
              className="transition hover:text-[#0052cc]"
            >
              Como funciona
            </a>
            <a
              href="#profissionais"
              onClick={() => setView('client')}
              className="transition hover:text-[#0052cc]"
            >
              Profissionais
            </a>
            <a
              href="#seguranca"
              onClick={() => setView('client')}
              className="transition hover:text-[#0052cc]"
            >
              Segurança &amp; FAQ
            </a>
          </nav>

          {/* Seletor Exclusivo de 3 Modos + Pedir Orçamento */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <PWAInstallButton />
            <div
              className="flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1"
              role="tablist"
              aria-label="Portais TáFeito"
            >
              <button
                type="button"
                role="tab"
                aria-selected={view === 'client'}
                onClick={switchToClient}
                title="Portal do Cliente"
                className={`rounded-lg px-2 py-1.5 text-[11px] font-bold transition sm:px-3 sm:text-xs ${
                  view === 'client'
                    ? 'bg-[#0052cc] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span className="hidden xl:inline">Portal </span>Cliente
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === 'profissional'}
                onClick={switchToProfissional}
                title="Portal Profissional"
                className={`rounded-lg px-2 py-1.5 text-[11px] font-bold transition sm:px-3 sm:text-xs ${
                  view === 'profissional'
                    ? 'bg-[#0052cc] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span className="hidden xl:inline">Portal </span>Profissional
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === 'empresa'}
                onClick={switchToEmpresa}
                title="Portal de Empresas"
                className={`rounded-lg px-2 py-1.5 text-[11px] font-bold transition sm:px-3 sm:text-xs ${
                  view === 'empresa'
                    ? 'bg-[#0052cc] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span className="hidden xl:inline">Portal </span>Empresa
              </button>
            </div>
            <button
              type="button"
              onClick={() => openQuoteModal('', heroCity)}
              className="hidden rounded-lg bg-[#0052cc] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#003e9c] md:inline-flex"
            >
              Pedir Orçamento
            </button>
            {isAdminUser && (
              <button
                type="button"
                onClick={() => setAdminModalOpen(true)}
                title="Consola Privada de Administração (KYC, 61 Especialidades, Reembolsos)"
                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-2 text-xs font-extrabold text-amber-800 transition hover:bg-amber-100"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Admin</span>
              </button>
            )}
            {authUser ? (
              <button
                type="button"
                onClick={() => void signOutApp()}
                title={`Conta ligada: ${authUser.email || authUser.displayName || 'Google'}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
              >
                <LogOut className="h-3.5 w-3.5 text-slate-500" />
                <span className="hidden sm:inline">
                  {(authUser.displayName || 'Conta').split(' ')[0]}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  void signInWithGoogle().catch(() => {
                    setStatusBanner('Login Google cancelado ou popup bloqueado.');
                  });
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-[#0052cc] transition hover:bg-blue-50"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Entrar</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ================= VISÃO DO CLIENTE ================= */}
      {view === 'client' && (
        <main>
          {/* HERO SECTION */}
          <section className="bg-gradient-to-br from-[#0a1f44] via-[#003e9c] to-[#0052cc] px-4 pb-20 pt-14 text-white">
            <div className="mx-auto max-w-5xl text-center">
              <span className="mb-4 inline-block rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-blue-100 backdrop-blur-sm">
                🇲🇿 Serviços em todo Moçambique · 61 Especialidades
              </span>
              <h1 className="mb-4 text-3xl font-extrabold leading-tight sm:text-5xl">
                Conectamos quem precisa com quem sabe fazer.
              </h1>
              <p className="mx-auto mb-8 max-w-2xl text-base text-blue-100 sm:text-lg">
                Peça orçamentos gratuitos em segundos e negocie diretamente no WhatsApp com até 3
                empresas verificadas da sua cidade ou bairro.
              </p>

              {/* Barra de Pesquisa Principal */}
              <form
                onSubmit={handleHeroSearch}
                className="mx-auto flex max-w-3xl flex-col gap-2 rounded-2xl bg-white p-2 text-slate-800 shadow-xl sm:flex-row"
              >
                <div className="flex flex-1 items-center gap-2 border-b border-slate-200 px-3 py-2 sm:border-b-0 sm:border-r sm:py-0">
                  <Search className="h-5 w-5 shrink-0 text-[#0052cc]" />
                  <input
                    type="text"
                    value={heroService}
                    onChange={(e) => setHeroService(e.target.value)}
                    placeholder="O que precisa? Ex: Eletricista, Limpeza, AC..."
                    className="w-full text-sm placeholder-slate-400 outline-none sm:text-base"
                  />
                </div>

                <div className="flex items-center gap-2 px-3 py-2 sm:w-56 sm:py-0">
                  <MapPin className="h-5 w-5 shrink-0 text-[#0052cc]" />
                  <select
                    value={MOZ_CITIES.includes(heroCity) ? heroCity : MOZ_CITIES[0]}
                    onChange={(e) => {
                      setHeroCity(e.target.value);
                      setHeroLocationData(undefined);
                    }}
                    className="w-full bg-transparent text-sm font-medium text-slate-700 outline-none sm:text-base"
                  >
                    {MOZ_CITIES.map((city) => (
                      <option key={city} value={city}>
                        {city}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleHeroDetectGps}
                    disabled={heroGpsLoading}
                    title="Detetar minha localização exata por GPS"
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-blue-50 px-2 py-1 text-[11px] font-bold text-[#0052cc] hover:bg-blue-100 disabled:opacity-50"
                  >
                    <Crosshair className="h-3.5 w-3.5" />
                    <span>{heroGpsLoading ? '...' : 'GPS'}</span>
                  </button>
                </div>

                <button
                  type="submit"
                  className="shrink-0 rounded-xl bg-[#0052cc] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#003e9c] sm:text-base"
                >
                  Pedir Orçamento
                </button>
              </form>

              {/* Sugestões Rápidas */}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm">
                <span className="text-blue-200">Mais procurados:</span>
                {QUICK_SUGGESTIONS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => openQuoteModal(item.prefill, heroCity)}
                    className="rounded-full bg-white/10 px-3 py-1 transition hover:bg-white/20"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* CATEGORIAS DE SERVIÇOS COM MEGA-MENU DE SUBCATEGORIAS (HOVER & CLIQUE) */}
          <section
            id="categorias"
            className="relative z-20 mx-auto -mt-8 max-w-7xl px-4 sm:px-6 lg:px-8"
          >
            <div
              onMouseLeave={() => setActiveMegaCatId(null)}
              className="relative rounded-2xl border border-slate-100 bg-white p-6 shadow-md sm:p-8"
            >
              <div className="mb-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
                    Qual serviço está à procura?
                  </h2>
                  <p className="text-sm text-slate-500">
                    Passe o cursor ou clique numa categoria para ver e escolher as subcategorias
                  </p>
                </div>
                <span className="self-start rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#0052cc]">
                  {state.specialties?.length ?? 61} especialidades disponíveis
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5 lg:grid-cols-10">
                {MEGA_CATEGORIES.map((cat) => {
                  const isActive = activeMegaCatId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onMouseEnter={() => setActiveMegaCatId(cat.id)}
                      onFocus={() => setActiveMegaCatId(cat.id)}
                      onClick={() =>
                        setActiveMegaCatId((prev) => (prev === cat.id ? null : cat.id))
                      }
                      className={`group flex flex-col items-center gap-2 rounded-xl border p-3 text-center transition ${
                        isActive
                          ? 'border-amber-300 bg-amber-50/80 shadow-sm'
                          : 'border-slate-100 bg-white hover:border-blue-300 hover:bg-blue-50/40'
                      }`}
                    >
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-full text-lg transition ${
                          isActive
                            ? 'bg-[#0052cc] text-white'
                            : 'bg-blue-50 text-[#0052cc] group-hover:bg-[#0052cc] group-hover:text-white'
                        }`}
                      >
                        {cat.emoji}
                      </div>
                      <span
                        className={`text-[11px] font-semibold leading-snug ${
                          isActive ? 'text-[#0a1f44]' : 'text-slate-700'
                        }`}
                      >
                        {cat.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Painel de Subcategorias ao passar o cursor ou clicar */}
              {(() => {
                const activeCat = MEGA_CATEGORIES.find((c) => c.id === activeMegaCatId);
                if (!activeCat) return null;
                return (
                  <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{activeCat.emoji}</span>
                        <h3 className="text-base font-extrabold text-slate-900">
                          {activeCat.label}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          openQuoteModal(activeCat.prefill, heroCity);
                          setActiveMegaCatId(null);
                        }}
                        className="text-xs font-bold text-[#0052cc] hover:underline"
                      >
                        Pedir orçamento em {activeCat.label} &rarr;
                      </button>
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                      {activeCat.groups.map((grp) => (
                        <div key={grp.title}>
                          <h4 className="mb-2.5 text-sm font-extrabold text-slate-900">
                            {grp.title}
                          </h4>
                          <ul className="space-y-1.5">
                            {grp.items.map((sub) => (
                              <li key={sub.label}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    openQuoteModal(sub.prefill, heroCity);
                                    setActiveMegaCatId(null);
                                  }}
                                  className="text-left text-sm text-slate-600 transition hover:font-semibold hover:text-[#0052cc]"
                                >
                                  {sub.label}
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>
          </section>

          {/* COMO FUNCIONA (3 PASSOS) */}
          <section id="como-funciona" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="mx-auto mb-12 max-w-2xl text-center">
              <h2 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
                Como funciona o TáFeito?
              </h2>
              <p className="mt-2 text-slate-600">
                Rápido, transparente e gratuito — sem pagamento de serviço dentro da vitrine.
              </p>
            </div>

            <div className="grid gap-8 md:grid-cols-3">
              <div className="relative rounded-2xl border border-slate-200 bg-white p-7">
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-[#0052cc] font-bold text-white">
                  1
                </div>
                <h3 className="mb-2 text-lg font-bold text-slate-900">Faça o seu pedido grátis</h3>
                <p className="text-sm leading-relaxed text-slate-600">
                  Indique o tipo de espaço, urgência, materiais, província/bairro e valide o seu
                  número com código OTP em menos de 1 minuto.
                </p>
              </div>

              <div className="relative rounded-2xl border border-slate-200 bg-white p-7">
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-[#0052cc] font-bold text-white">
                  2
                </div>
                <h3 className="mb-2 text-lg font-bold text-slate-900">
                  Até 3 orçamentos no WhatsApp
                </h3>
                <p className="text-sm leading-relaxed text-slate-600">
                  No máximo 3 profissionais/empresas verificados desbloqueiam o seu contacto com
                  moedas e enviam proposta direto no WhatsApp.
                </p>
              </div>

              <div className="relative rounded-2xl border border-slate-200 bg-white p-7">
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-[#0052cc] font-bold text-white">
                  3
                </div>
                <h3 className="mb-2 text-lg font-bold text-slate-900">Negocie e avalie</h3>
                <p className="text-sm leading-relaxed text-slate-600">
                  Combine o preço final direto com o profissional e, após a conclusão, avalie de 1 a
                  5 estrelas na plataforma.
                </p>
              </div>
            </div>
          </section>

          {/* ORÇAMENTOS DIRETOS & EMPRESA VERIFICADA COM AVALIAÇÃO */}
          <section id="precos" className="border-y border-slate-200 bg-white py-16">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#0052cc]">
                    Sem Preço Fixo na Vitrine
                  </span>
                  <h2 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
                    Peça orçamento gratuito em Moçambique
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    O cliente não paga dentro da plataforma. O orçamento é personalizado e negociado
                    direto via WhatsApp.
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => openQuoteModal('', heroCity)}
                    className="text-sm font-semibold text-[#0052cc] hover:underline"
                  >
                    Pedir orçamento grátis &rarr;
                  </button>
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {AVERAGE_PRICES.map((item) => (
                  <div
                    key={item.title}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 p-5 transition hover:border-blue-300 hover:shadow-md"
                  >
                    <div>
                      <div className="mb-3 flex items-start justify-between">
                        <span className="rounded-md bg-blue-50 px-2.5 py-1 text-xs font-semibold text-[#003e9c]">
                          {item.badge}
                        </span>
                        <span className="text-xs text-slate-400">★ {item.rating}</span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900">{item.title}</h3>
                      <p className="mt-1 text-xs text-slate-500">{item.desc}</p>
                    </div>
                    <div className="mt-5 border-t border-slate-100 pt-4">
                      <span className="block text-xs text-slate-400">Modelo de contratação</span>
                      <span className="text-sm font-extrabold text-emerald-700">
                        {item.range}
                      </span>
                      <button
                        type="button"
                        onClick={() => openQuoteModal(item.prefill, heroCity)}
                        className="mt-3 w-full rounded-lg bg-blue-50 py-2 text-xs font-semibold text-[#003e9c] transition hover:bg-[#0052cc] hover:text-white"
                      >
                        Pedir Orçamento Grátis
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Perfil Público & Média de Avaliações Pós-Serviço */}
              <div className="mt-8 flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0052cc] font-bold text-white">
                    TF
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-extrabold text-slate-900">
                        {state.businessConfig.mpesaHolderName}
                      </h3>
                      {state.kycStatus === 'Verificado' && (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                          <BadgeCheck className="h-3.5 w-3.5" />
                          Identidade Verificada
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                        <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                        {publicRatingStats.avg.toFixed(1)} ({publicRatingStats.count}{' '}
                        avaliações)
                      </span>
                    </div>
                    {state.leadReviews && state.leadReviews.length > 0 && (
                      <p className="mt-1 text-xs text-slate-600">
                        Última avaliação ({state.leadReviews[0].clientName}): “
                        {state.leadReviews[0].comment}”
                      </p>
                    )}
                  </div>
                </div>
                <a
                  href="#profissionais"
                  className="shrink-0 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  Acompanhar &amp; Avaliar
                </a>
              </div>
            </div>
          </section>

          {/* PROFISSIONAIS VERIFICADOS & ACOMPANHAMENTO ATÉ À PORTA */}
          <section
            id="profissionais"
            className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8"
          >
            <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm sm:p-10">
              <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#0052cc]">
                    Profissionais &amp; Acompanhamento
                  </span>
                  <h2 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
                    Encontre um profissional verificado, veja o preço antes de pedir e acompanhe a
                    chegada até à sua porta.
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={switchToProfissional}
                  className="shrink-0 rounded-xl bg-blue-50 px-4 py-2.5 text-xs font-bold text-[#0052cc] transition hover:bg-[#0052cc] hover:text-white"
                >
                  Entrar no Modo Profissional &rarr;
                </button>
              </div>

              <div className="grid gap-6 md:grid-cols-3">
                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5">
                  <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                    <BadgeCheck className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">
                    Profissionais verificados (BI ou Passaporte)
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    Todos os técnicos e empresas passam por validação do Bilhete de Identidade ou Passaporte (KYC)
                    pela equipa TáFeito antes de desbloquearem contactos.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5">
                  <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-[#0052cc]">
                    <Star className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">
                    Transparência antes de pedir
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    Consulte avaliações reais, compare até 3 propostas no WhatsApp e confirme o
                    valor antes da deslocação do profissional.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5">
                  <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                    <Navigation className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">
                    Chegada até à sua porta
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    Acompanhe o estado do pedido desde a validação OTP e aceitação até à chegada ao
                    seu bairro e conclusão com avaliação.
                  </p>
                </div>
              </div>

              {/* Acompanhamento inline do pedido mais recente (sem aba separada) */}
              {latestLead && (
                <div className="mt-8 rounded-2xl border border-blue-100 bg-blue-50/40 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#0052cc]">
                        Acompanhamento do Pedido Mais Recente
                      </span>
                      <h3 className="text-sm font-extrabold text-slate-900">
                        {latestLead.service} · {latestLead.city} ({latestLead.bairro})
                      </h3>
                    </div>
                    {latestLead.status !== 'completed' ? (
                      <button
                        type="button"
                        onClick={() => handleCompleteLead(latestLead.id)}
                        className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                      >
                        Marcar como Concluído
                      </button>
                    ) : (
                      <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">
                        Serviço Concluído
                      </span>
                    )}
                  </div>

                  <div className="mt-3 grid grid-cols-4 gap-2">
                    {[
                      'Pedido Validado',
                      'Profissional Aceite',
                      'A Caminho da Porta',
                      'Concluído',
                    ].map((stage, idx) => {
                      const currentStage =
                        latestLead.status === 'completed'
                          ? 4
                          : latestLeadUnlocks > 0
                            ? 3
                            : latestLead.otpValidated
                              ? 2
                              : 1;
                      const active = idx + 1 <= currentStage;
                      return (
                        <div key={stage} className="space-y-1">
                          <div
                            className={`h-1.5 rounded-full ${
                              active ? 'bg-[#0052cc]' : 'bg-slate-200'
                            }`}
                          />
                          <p
                            className={`text-[10px] font-semibold ${
                              active ? 'text-[#003e9c]' : 'text-slate-400'
                            }`}
                          >
                            {stage}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {!latestLeadReview && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (clientComment.trim().length < 3) return;
                        handleSubmitReview({
                          leadId: latestLead.id,
                          clientName: latestLead.clientName,
                          proId: 'kyc-empresa-principal',
                          proName:
                            latestLead.unlockedByNames?.[0] ||
                            `${state.profile.firstName} ${state.profile.lastName}`.trim(),
                          rating: clientRating,
                          comment: clientComment.trim(),
                        });
                        setClientComment('');
                      }}
                      className="mt-4 flex flex-col gap-2 border-t border-blue-100 pt-3 sm:flex-row sm:items-center"
                    >
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setClientRating(star)}
                            aria-label={`${star} estrelas`}
                          >
                            <Star
                              className={`h-4 w-4 ${
                                star <= clientRating
                                  ? 'fill-amber-500 text-amber-500'
                                  : 'text-slate-300'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        value={clientComment}
                        onChange={(e) => setClientComment(e.target.value)}
                        placeholder="Deixe uma avaliação (1 a 5 estrelas) após o serviço..."
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#0052cc] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="rounded-lg bg-[#0052cc] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#003e9c]"
                      >
                        Avaliar
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* QUEM CONTRATOU RECOMENDA (FEEDBACKS MOÇAMBIQUE COM ASPAS AMARELAS) */}
          <section className="border-y border-slate-200 bg-white py-16">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <div className="mx-auto mb-12 max-w-2xl text-center">
                <h2 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
                  Quem contratou recomenda
                </h2>
                <p className="mt-2 text-sm text-slate-500 sm:text-base">
                  Milhares de clientes e profissionais felizes em todo Moçambique
                </p>
              </div>

              <div className="grid gap-8 md:grid-cols-3">
                {CLIENT_RECOMMENDATIONS.map((rec) => (
                  <article key={rec.id} className="flex flex-col justify-between px-2">
                    <div>
                      <svg
                        viewBox="0 0 48 36"
                        className="mb-3 h-9 w-11 fill-yellow-400"
                        aria-hidden="true"
                      >
                        <path d="M13.4 36C6.1 36 0 30.2 0 21.7 0 11.4 7.7 3.2 18.8 0l2.1 4.6C13.7 7.1 10.2 12 9.7 16.9c1.1-.4 2.4-.7 3.7-.7 5.6 0 9.8 4.2 9.8 9.9 0 5.8-4.4 9.9-9.8 9.9zm24.8 0c-7.3 0-13.4-5.8-13.4-14.3 0-10.3 7.7-18.5 18.8-21.7l2.1 4.6c-7.2 2.5-10.7 7.4-11.2 12.3 1.1-.4 2.4-.7 3.7-.7 5.6 0 9.8 4.2 9.8 9.9 0 5.8-4.4 9.9-9.8 9.9z" />
                      </svg>
                      <p className="text-sm italic leading-relaxed text-slate-600">
                        {rec.quote}
                      </p>
                    </div>

                    <div className="mt-5 text-sm leading-snug text-slate-700">
                      <p>
                        <strong className="font-extrabold text-slate-900">
                          {rec.serviceLabel}
                        </strong>{' '}
                        <span className="font-semibold text-slate-800">· {rec.clientName}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">{rec.detailLine}</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>

          {/* SEÇÃO PARA EMPRESAS + PAGAMENTOS NACIONAIS */}
          <section id="para-empresas" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
            <div className="grid items-center gap-10 rounded-3xl bg-[#0a1f44] p-8 text-white shadow-xl sm:p-12 lg:grid-cols-2">
              <div>
                <span className="mb-4 inline-block rounded-full bg-[#0052cc] px-3 py-1 text-xs font-bold uppercase">
                  Para Empresas e Prestadores
                </span>
                <h2 className="mb-4 text-2xl font-extrabold leading-tight sm:text-4xl">
                  Tem uma empresa de serviços? Conquiste novos clientes todos os dias.
                </h2>
                <p className="mb-6 text-sm leading-relaxed text-blue-100 sm:text-base">
                  No <strong>TáFeito</strong>, não cobramos comissões sobre o seu trabalho. A sua
                  empresa compra pacotes de <strong>Moedas</strong> em Meticais e só gasta moedas
                  para desbloquear o WhatsApp dos pedidos que lhe interessam — além de poder
                  publicar vagas no <strong>Modo Empresa</strong>.
                </p>

                {/* Pagamentos Nacionais */}
                <div className="mb-7">
                  <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-blue-300">
                    Pagamentos Nacionais Integrados:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <span className="rounded-lg bg-red-600/90 px-3 py-1.5 text-xs font-bold text-white">
                      M-Pesa (Vodacom)
                    </span>
                    <span className="rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-bold text-white">
                      e-Mola (Movitel)
                    </span>
                    <span className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white">
                      mKesh (Tmcel)
                    </span>
                    <span className="rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold text-white">
                      Ponto24 / Visa
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={switchToEmpresa}
                    className="rounded-xl bg-white px-5 py-3 text-sm font-bold text-[#0a1f44] shadow-md transition hover:bg-blue-50"
                  >
                    Aceder ao Modo Empresa &rarr;
                  </button>
                  <button
                    type="button"
                    onClick={switchToProfissional}
                    className="rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/20"
                  >
                    Modo Profissional &rarr;
                  </button>
                </div>
              </div>

              {/* Pacotes de Moedas para Moçambique */}
              <div className="grid gap-4 sm:grid-cols-3">
                {COIN_PACKAGES.map((pkg) => (
                  <div
                    key={pkg.id}
                    className={`flex flex-col justify-between rounded-2xl p-5 ${
                      pkg.popular
                        ? 'relative border-2 border-blue-300 bg-[#0052cc] shadow-lg'
                        : 'border border-white/15 bg-white/10'
                    }`}
                  >
                    {pkg.popular && (
                      <span className="absolute -top-3 right-3 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#003e9c]">
                        Mais Popular
                      </span>
                    )}
                    <div>
                      <span className="text-xs font-semibold text-blue-200">{pkg.label}</span>
                      <div className="mt-1 text-2xl font-extrabold">{pkg.coins} Moedas</div>
                      <div className="text-sm font-bold text-amber-300">
                        {pkg.priceMzn.toLocaleString('pt-PT')} MT
                      </div>
                      <p className="mt-2 text-xs text-blue-100">{pkg.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        switchToProfissional();
                        openTopupModal(pkg.priceMzn);
                      }}
                      className={`mt-4 w-full rounded-lg py-2 text-xs font-bold transition ${
                        pkg.popular
                          ? 'bg-white text-[#003e9c] hover:bg-blue-50'
                          : 'bg-[#0052cc] text-white hover:bg-blue-500'
                      }`}
                    >
                      Comprar {pkg.coins} Moedas
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* SEGURANÇA & FAQ */}
          <section id="seguranca" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
            <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm sm:p-10">
              <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0052cc]">
                    <ShieldCheck className="h-4 w-4" />
                    Segurança &amp; FAQ
                  </span>
                  <h2 className="mt-1 text-2xl font-extrabold text-slate-900">
                    Perguntas Frequentes
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => openQuoteModal('', heroCity)}
                  className="self-start rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
                >
                  Pedir um serviço
                </button>
              </div>

              <div id="faq" className="divide-y divide-slate-200 border-t border-slate-200">
                {FAQ_ITEMS.map((faq) => {
                  const isOpen = openFaqId === faq.id;
                  return (
                    <div key={faq.id} className="py-4">
                      <button
                        type="button"
                        onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                        className="flex w-full items-center justify-between gap-4 text-left"
                      >
                        <span className="text-sm font-bold text-slate-900 sm:text-base">
                          {faq.question}
                        </span>
                        <ChevronDown
                          className={`h-5 w-5 shrink-0 text-slate-500 transition-transform ${
                            isOpen ? 'rotate-180 text-[#0052cc]' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                          {faq.answer}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </main>
      )}

      {view === 'profissional' && (
        <ModoProfissionalView
          profileName={state.profile.firstName || 'Profissional'}
          profileFullName={`${state.profile.firstName} ${state.profile.lastName}`.trim()}
          proBio={state.profile.proBio}
          availability={
            (['NOW', 'TODAY', 'PAUSE_TOMORROW', 'OFFLINE'].includes(state.availability)
              ? state.availability
              : 'NOW') as AvailabilityMode
          }
          walletBalanceMzn={state.walletBalanceMzn}
          coinsBalance={state.coinsBalance ?? 60}
          kycStatus={state.kycStatus ?? 'Pendente'}
          idDocumentUrl={state.idDocumentUrl ?? ''}
          idDocumentType={state.idDocumentType}
          idDocumentNumber={state.idDocumentNumber}
          leads={state.leads}
          walletTransactions={state.walletTransactions}
          coinTransactions={state.coinTransactions ?? []}
          businessConfig={state.businessConfig}
          ratingAvg={publicRatingStats.avg}
          statusBanner={statusBanner}
          proMatchingProvinces={state.profile.proMatchingProvinces ?? ['Maputo Cidade', 'Maputo Província']}
          proNotificationsEnabled={state.profile.proNotificationsEnabled !== false}
          notifications={state.notifications ?? []}
          onChangeAvailability={handleChangeAvailability}
          onBackToClient={switchToClient}
          onOpenTopup={openTopupModal}
          onUnlockLead={handleUnlockLead}
          onCompleteLead={handleCompleteLead}
          onReportLead={handleReportLead}
          onUploadBi={handleUploadBi}
          onSaveProProfile={handleSaveProProfile}
          onSaveMatchingPreferences={handleSaveMatchingPreferences}
          onMarkNotificationsRead={handleMarkNotificationsRead}
        />
      )}

      {view === 'empresa' && (
        <EmpresaDashboard
          walletBalanceMzn={state.walletBalanceMzn}
          coinsBalance={state.coinsBalance ?? 60}
          kycStatus={state.kycStatus ?? 'Pendente'}
          idDocumentUrl={state.idDocumentUrl ?? ''}
          idDocumentType={state.idDocumentType}
          idDocumentNumber={state.idDocumentNumber}
          leads={state.leads}
          transactions={state.walletTransactions}
          coinTransactions={state.coinTransactions ?? []}
          businessConfig={state.businessConfig}
          companyVacancies={state.companyVacancies ?? []}
          jobApplications={state.jobApplications ?? []}
          statusBanner={statusBanner}
          onBackToClient={switchToClient}
          onOpenTopup={openTopupModal}
          onUnlockLead={handleUnlockLead}
          onReportLead={handleReportLead}
          onUploadBi={handleUploadBi}
          onSaveBusinessConfig={handleSaveBusinessConfig}
          onPublishVacancy={handlePublishVacancy}
          onToggleVacancyStatus={handleToggleVacancyStatus}
          onSubmitApplication={handleSubmitApplication}
          onUpdateApplicationStatus={handleUpdateApplicationStatus}
        />
      )}

      {/* ================= FOOTER ================= */}
      <footer className="mt-12 bg-[#0a1f44] text-blue-100">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
          <div>
            <Logo variant="light" />
            <p className="mt-3 text-xs leading-relaxed text-blue-200">
              Encontre um profissional verificado, veja o preço antes de pedir e acompanhe a
              chegada até à sua porta.
            </p>
            <div className="mt-4 flex flex-wrap gap-1.5 text-[10px] font-bold">
              <span className="rounded bg-white/10 px-2 py-0.5">M-Pesa</span>
              <span className="rounded bg-white/10 px-2 py-0.5">e-Mola</span>
              <span className="rounded bg-white/10 px-2 py-0.5">mKesh</span>
              <span className="rounded bg-white/10 px-2 py-0.5">Ponto24</span>
            </div>
          </div>

          <div>
            <h4 className="mb-3 text-sm font-bold text-white">TáFeito</h4>
            <ul className="space-y-2 text-xs text-blue-200">
              <li>
                <a href="#categorias" onClick={() => setView('client')} className="hover:text-white">
                  Serviços
                </a>
              </li>
              <li>
                <a
                  href="#como-funciona"
                  onClick={() => setView('client')}
                  className="hover:text-white"
                >
                  Como funciona
                </a>
              </li>
              <li>
                <a
                  href="#profissionais"
                  onClick={() => setView('client')}
                  className="hover:text-white"
                >
                  Profissionais
                </a>
              </li>
              <li>
                <a href="#seguranca" onClick={() => setView('client')} className="hover:text-white">
                  Segurança
                </a>
              </li>
              <li>
                <a href="#faq" onClick={() => setView('client')} className="hover:text-white">
                  FAQ
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="mb-3 text-sm font-bold text-white">Serviços</h4>
            <ul className="space-y-2 text-xs text-blue-200">
              <li>
                <a href="#categorias" onClick={() => setView('client')} className="hover:text-white">
                  Todos os serviços
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openQuoteModal('Limpeza Geral Residencial', heroCity)}
                  className="hover:text-white"
                >
                  Limpeza
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openQuoteModal('Reparação de Fugas e Torneiras', heroCity)}
                  className="hover:text-white"
                >
                  Canalização
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openQuoteModal('Instalações Elétricas Residenciais', heroCity)}
                  className="hover:text-white"
                >
                  Eletricidade
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openQuoteModal('Pintura Residencial e Comercial', heroCity)}
                  className="hover:text-white"
                >
                  Pintura
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="mb-3 text-sm font-bold text-white">Empresa</h4>
            <ul className="space-y-2 text-xs text-blue-200">
              <li>
                <button
                  type="button"
                  onClick={() => setLegalSection('suporte')}
                  className="hover:text-white"
                >
                  Suporte
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setLegalSection('contacto')}
                  className="hover:text-white"
                >
                  Contacto
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setLegalSection('termos')}
                  className="hover:text-white"
                >
                  Termos
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setLegalSection('privacidade')}
                  className="hover:text-white"
                >
                  Privacidade
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setLegalSection('cancelamentos')}
                  className="hover:text-white"
                >
                  Cancelamentos e reembolsos
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setLegalSection('eliminar-conta')}
                  className="hover:text-white"
                >
                  Eliminar conta
                </button>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 py-5 text-center text-xs text-blue-300">
          &copy; 2026 TáFeito · Maputo, Moçambique ·{' '}
          <a href="/termos.html" className="underline hover:text-white">Termos de Uso</a> ·{' '}
          <a href="/privacidade.html" className="underline hover:text-white">Política de Privacidade</a>
        </div>
      </footer>

      <QuoteModal
        open={quoteModalOpen}
        prefillService={quotePrefillService}
        prefillCity={quotePrefillCity}
        prefillLocation={heroLocationData}
        specialties={state.specialties}
        onClose={() => setQuoteModalOpen(false)}
        onSubmitLead={handleSubmitLead}
        onSwitchToEmpresa={switchToEmpresa}
      />

      <TopupModal
        open={topupModalOpen}
        initialAmount={topupInitialAmount}
        businessConfig={state.businessConfig}
        onClose={() => setTopupModalOpen(false)}
        onTopupSuccess={handleTopupSuccess}
      />

      <LegalSupportModal
        section={legalSection}
        businessConfig={state.businessConfig}
        onClose={() => setLegalSection(null)}
        onConfirmDeleteAccount={handleConfirmDeleteAccount}
      />

      <CookieConsentBanner onOpenPrivacy={() => setLegalSection('privacidade')} />

      {isAdminUser && (
        <AdminConsoleModal
          open={adminModalOpen}
          adminEmail={authUser?.email || 'chomarselemanej@gmail.com'}
          kycProfiles={state.kycProfiles ?? []}
          specialties={state.specialties}
          leads={state.leads}
          coinsBalance={state.coinsBalance ?? 0}
          onClose={() => setAdminModalOpen(false)}
          onAdminStatePatch={(patch) => {
            setState((prev) => ({
              ...prev,
              ...(patch.kycStatus ? { kycStatus: patch.kycStatus } : {}),
              ...(patch.kycProfiles ? { kycProfiles: patch.kycProfiles } : {}),
              ...(patch.specialties ? { specialties: patch.specialties } : {}),
              ...(patch.leads ? { leads: patch.leads } : {}),
              ...(typeof patch.coinsBalance === 'number'
                ? { coinsBalance: patch.coinsBalance }
                : {}),
              ...(patch.prependCoinTx
                ? {
                    coinTransactions: [
                      patch.prependCoinTx,
                      ...(prev.coinTransactions ?? []),
                    ],
                  }
                : {}),
            }));
            if (patch.banner) {
              setStatusBanner(patch.banner);
            }
          }}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
