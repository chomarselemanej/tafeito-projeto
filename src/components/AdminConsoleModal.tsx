import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  Coins,
  ExternalLink,
  FileCheck2,
  Lock,
  Rocket,
  RotateCcw,
  Search,
  Shield,
  SlidersHorizontal,
  X,
  XCircle,
} from 'lucide-react';
import { getAccessToken, getCurrentUid } from '../supabase';
import {
  adminRefundLeadInDb,
  adminSetUserKycStatusInDb,
  fetchUsersForAdmin,
  type AdminUserRecord,
} from '../services/supabaseSync';
import type {
  CoinTransaction,
  KycProfile,
  KycStatus,
  LeadItem,
  SpecialtyItem,
} from '../types/dajeito';
import { idDocumentShortLabel, isIdDocumentExpired, sanitizeImageDataUrl } from '../utils/security';

interface SecurityEventItem {
  id: string;
  timestamp: string;
  type: string;
  ip: string;
  method: string;
  path: string;
  reason: string;
}

interface AdminConsoleModalProps {
  open: boolean;
  adminEmail: string;
  kycProfiles: KycProfile[];
  specialties: SpecialtyItem[];
  leads: LeadItem[];
  coinsBalance: number;
  onClose: () => void;
  onAdminStatePatch: (patch: {
    kycStatus?: KycStatus;
    kycProfiles?: KycProfile[];
    specialties?: SpecialtyItem[];
    leads?: LeadItem[];
    coinsBalance?: number;
    prependCoinTx?: CoinTransaction;
    banner?: string;
  }) => void;
}

type AdminTab = 'kyc' | 'specialties' | 'refunds' | 'launch';

export const AdminConsoleModal: React.FC<AdminConsoleModalProps> = ({
  open,
  adminEmail,
  kycProfiles,
  specialties,
  leads,
  coinsBalance,
  onClose,
  onAdminStatePatch,
}) => {
  const [tab, setTab] = useState<AdminTab>('kyc');
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [serverKycProfiles, setServerKycProfiles] = useState<KycProfile[]>(kycProfiles);
  const [cloudUsers, setCloudUsers] = useState<AdminUserRecord[]>([]);
  const [specialtySearch, setSpecialtySearch] = useState('');
  const [coinDrafts, setCoinDrafts] = useState<Record<string, number>>({});
  const [securityEvents, setSecurityEvents] = useState<SecurityEventItem[]>([]);
  const [healthStatus, setHealthStatus] = useState<{
    geminiConfigured?: boolean;
    mpesaConfigured?: boolean;
    mpesaEnvironment?: string;
    emolaConfigured?: boolean;
    otpConfigured?: boolean;
    otpProvider?: string;
  }>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const getAdminHeaders = async (withJson = true): Promise<Record<string, string>> => {
    const token = await getAccessToken();
    if (!token) {
      throw new Error('Sessão expirada. Inicie sessão novamente como administrador.');
    }
    return {
      Authorization: `Bearer ${token}`,
      'X-Requested-With': 'XMLHttpRequest',
      ...(withJson ? { 'Content-Type': 'application/json' } : {}),
    };
  };

  const loadAdminOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const headers = await getAdminHeaders(false);
      const [res, healthRes] = await Promise.all([
        fetch('/api/admin/overview', { headers }),
        fetch('/api/health').catch(() => null),
      ]);
      if (healthRes && healthRes.ok) {
        const hJson = (await healthRes.json()) as typeof healthStatus;
        setHealthStatus(hJson);
      }
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        kycProfiles?: KycProfile[];
        specialties?: SpecialtyItem[];
        leads?: LeadItem[];
        securityEvents?: SecurityEventItem[];
      };
      if (!res.ok) {
        throw new Error(data.error || 'Acesso administrativo recusado.');
      }
      if (data.kycProfiles) setServerKycProfiles(data.kycProfiles);
      if (data.securityEvents) setSecurityEvents(data.securityEvents);
      if (data.specialties) {
        const drafts: Record<string, number> = {};
        for (const s of data.specialties) {
          drafts[s.id] = s.unlockCostCoins;
        }
        setCoinDrafts(drafts);
      }

      if (await getCurrentUid()) {
        try {
          const users = await fetchUsersForAdmin();
          setCloudUsers(users);
        } catch {
          // A lista de contas é opcional se estiver offline
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao carregar consola privada.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Ao abrir a consola: limpa mensagens e carrega os dados do servidor (uma única vez).
  useEffect(() => {
    if (!open) return;
    setNotice(null);
    setError(null);
    void loadAdminOverview();
  }, [open, loadAdminOverview]);

  // Mantém os dados em sincronia com o painel principal SEM apagar a mensagem de sucesso
  // (antes, aprovar atualizava o painel e este efeito apagava logo o aviso e recarregava tudo).
  useEffect(() => {
    if (!open) return;
    const drafts: Record<string, number> = {};
    for (const sp of specialties) {
      drafts[sp.id] = sp.unlockCostCoins;
    }
    setCoinDrafts(drafts);
  }, [open, specialties]);

  useEffect(() => {
    if (!open) return;
    setServerKycProfiles(kycProfiles);
  }, [open, kycProfiles]);

  const filteredSpecialties = useMemo(() => {
    const q = specialtySearch.trim().toLowerCase();
    if (!q) return specialties;
    return specialties.filter(
      (s) =>
        s.name.toLowerCase().includes(q) || s.categoryName.toLowerCase().includes(q)
    );
  }, [specialties, specialtySearch]);

  const reportedLeads = useMemo(
    () => leads.filter((l) => l.reportedSpam || l.refunded),
    [leads]
  );

  if (!open) return null;

  const handleKycDecision = async (profileId: string, status: KycStatus) => {
    setBusyId(profileId);
    setError(null);
    setNotice(null);
    try {
      const headers = await getAdminHeaders(true);
      const res = await fetch(`/api/admin/kyc/${encodeURIComponent(profileId)}/decision`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ status }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        kycStatus?: KycStatus;
        kycProfiles?: KycProfile[];
        message?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Erro ao atualizar estado do BI.');
      }
      if (data.kycProfiles) setServerKycProfiles(data.kycProfiles);
      onAdminStatePatch({
        kycStatus: data.kycStatus,
        kycProfiles: data.kycProfiles,
        banner: data.message,
      });
      setNotice(data.message || `BI atualizado para ${status}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao decidir KYC.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCloudUserKyc = async (targetUid: string, status: KycStatus) => {
    setBusyId(`fs-${targetUid}`);
    setError(null);
    setNotice(null);
    try {
      await adminSetUserKycStatusInDb(targetUid, status);
      setCloudUsers((prev) =>
        prev.map((u) => (u.uid === targetUid ? { ...u, kycStatus: status } : u))
      );
      if ((await getCurrentUid()) === targetUid) {
        onAdminStatePatch({
          kycStatus: status,
          banner: `Conta atualizada para ${status}.`,
        });
      }
      setNotice(`Utilizador atualizado para "${status}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar BI.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveSpecialtyCost = async (specialtyId: string) => {
    const cost = Math.max(1, Math.min(500, Math.round(Number(coinDrafts[specialtyId] || 8))));
    setBusyId(specialtyId);
    setError(null);
    setNotice(null);
    try {
      const headers = await getAdminHeaders(true);
      const res = await fetch(`/api/admin/specialties/${encodeURIComponent(specialtyId)}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ unlockCostCoins: cost }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        specialties?: SpecialtyItem[];
        leads?: LeadItem[];
        message?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Erro ao atualizar custo da especialidade.');
      }
      onAdminStatePatch({
        specialties: data.specialties,
        leads: data.leads,
        banner: data.message,
      });
      setNotice(data.message || 'Preço em moedas atualizado.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao guardar especialidade.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRefundLead = async (leadId: string) => {
    setBusyId(`refund-${leadId}`);
    setError(null);
    setNotice(null);
    try {
      const headers = await getAdminHeaders(true);
      const res = await fetch(`/api/admin/leads/${encodeURIComponent(leadId)}/refund`, {
        method: 'POST',
        headers,
        body: JSON.stringify({}),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        lead?: LeadItem;
        coinsBalance?: number;
        coinTransaction?: CoinTransaction;
        message?: string;
      };
      if (!res.ok || !data.lead) {
        throw new Error(data.error || 'Erro ao reembolsar moedas.');
      }
      const nextCoins =
        typeof data.coinsBalance === 'number' ? data.coinsBalance : coinsBalance;
      onAdminStatePatch({
        leads: leads.map((l) => (l.id === leadId ? data.lead! : l)),
        coinsBalance: nextCoins,
        prependCoinTx: data.coinTransaction,
        banner: data.message,
      });
      const adminUid = await getCurrentUid();
      if (adminUid && data.coinTransaction) {
        void adminRefundLeadInDb({
          adminUid,
          nextCoinsBalance: nextCoins,
          coinTx: data.coinTransaction,
        }).catch(() => {});
      }
      setNotice(data.message || 'Moedas reembolsadas com sucesso.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao processar reembolso.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-3 backdrop-blur-sm sm:p-6">
      <div className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
        {/* Header Privado Admin */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#0a1f44] px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0052cc]">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-extrabold">Consola Privada de Administração</h2>
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-200">
                  <Lock className="h-3 w-3" />
                  Acesso Restrito
                </span>
              </div>
              <p className="text-xs text-blue-200">Sessão verificada: {adminEmail}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar consola admin"
            className="rounded-lg p-2 text-blue-200 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navegação interna */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 bg-slate-50 px-6 py-3">
          <button
            type="button"
            onClick={() => setTab('kyc')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              tab === 'kyc'
                ? 'bg-[#0052cc] text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            <span>Aprovar identidades ({serverKycProfiles.length + cloudUsers.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('specialties')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              tab === 'specialties'
                ? 'bg-[#0052cc] text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>61 Especialidades</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('refunds')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              tab === 'refunds'
                ? 'bg-[#0052cc] text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reembolsos &amp; Denúncias ({reportedLeads.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('launch')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              tab === 'launch'
                ? 'bg-[#0052cc] text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Rocket className="h-3.5 w-3.5" />
            <span>Guia M-Pesa &amp; Publicar Hoje</span>
          </button>
        </div>

        {/* Corpo scrollável */}
        <div className="flex-1 overflow-y-auto p-6">
          {notice && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{notice}</span>
            </div>
          )}
          {error && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {loading && (
            <div className="mb-4 rounded-xl border border-blue-100 bg-blue-50 px-4 py-2.5 text-xs font-medium text-[#0052cc]">
              A sincronizar dados verificados do servidor...
            </div>
          )}

          {/* ABA 1: APROVAR / REJEITAR BIs */}
          {tab === 'kyc' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Validação de Identidade — BI, Passaporte ou DIRE (Foto + Data de Validade)
                </h3>
                <p className="text-xs text-slate-500">
                  Apenas contas <strong>Verificadas</strong> e com documento dentro da validade recebem
                  ofertas e desbloqueiam contactos de clientes. Documentos expirados não podem ser aprovados.
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {serverKycProfiles.map((prof) => {
                  const safeImg = sanitizeImageDataUrl(prof.idDocumentUrl);
                  const profMissing = !prof.idDocumentExpiry;
                  const profExpired = !profMissing && isIdDocumentExpired(prof.idDocumentExpiry);
                  const profBlockApprove = profMissing || profExpired;
                  return (
                    <div
                      key={prof.id}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                    >
                      <div>
                        <div className="mb-2 flex items-start justify-between gap-2">
                          <div>
                            <h4 className="text-sm font-extrabold text-slate-900">{prof.name}</h4>
                            <p className="text-xs text-slate-500">
                              {prof.province} · {prof.phone}
                            </p>
                          </div>
                          <span
                            className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                              prof.status === 'Verificado'
                                ? 'bg-emerald-100 text-emerald-800'
                                : prof.status === 'Rejeitado'
                                  ? 'bg-red-100 text-red-700'
                                  : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {prof.status}
                          </span>
                        </div>
                        <p className="mb-2 text-xs text-slate-600">{prof.specialtySummary}</p>
                        <p className="mb-3 flex flex-wrap items-center gap-2 text-xs">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                              prof.idDocumentType === 'Passaporte'
                                ? 'bg-violet-100 text-violet-800'
                                : 'bg-sky-100 text-sky-800'
                            }`}
                          >
                            {idDocumentShortLabel(prof.idDocumentType)}
                          </span>
                          <span className="font-mono font-bold text-slate-700">
                            {prof.idDocumentNumber || 'Nº não indicado'}
                          </span>
                          <span
                            className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                              profBlockApprove ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            Validade: {prof.idDocumentExpiry || 'não indicada'}
                            {profExpired ? ' (EXPIRADO)' : profMissing ? '' : ' (válido ✓)'}
                          </span>
                        </p>
                        {prof.proCategories && prof.proCategories.length > 0 && (
                          <p className="mb-3 text-[11px] text-slate-500">
                            Categorias: {prof.proCategories.join(', ')}
                          </p>
                        )}

                        {safeImg ? (
                          <img
                            src={safeImg}
                            alt={`${idDocumentShortLabel(prof.idDocumentType)} de ${prof.name}`}
                            className="mb-4 max-h-44 w-full rounded-xl border border-slate-200 bg-slate-50 object-contain"
                          />
                        ) : (
                          <div className="mb-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-400">
                            Sem imagem de {idDocumentShortLabel(prof.idDocumentType)} anexada
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                        <button
                          type="button"
                          disabled={busyId === prof.id || profBlockApprove}
                          title={
                            profBlockApprove
                              ? 'Não é possível aprovar: a validade do documento falta ou está expirada.'
                              : undefined
                          }
                          onClick={() => void handleKycDecision(prof.id, 'Verificado')}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                          <BadgeCheck className="h-3.5 w-3.5" />
                          <span>
                            {busyId === prof.id
                              ? 'A aprovar…'
                              : `Aprovar ${idDocumentShortLabel(prof.idDocumentType)} e liberar ofertas`}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId === prof.id}
                          onClick={() => void handleKycDecision(prof.id, 'Rejeitado')}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-60"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Rejeitar</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {cloudUsers.length > 0 && (
                <div className="space-y-3 pt-2">
                  <h4 className="text-sm font-extrabold text-slate-900">
                    Contas Google em Nuvem
                  </h4>
                  <div className="grid gap-3 md:grid-cols-2">
                    {cloudUsers.map((cu) => {
                      const safeImg = sanitizeImageDataUrl(cu.idDocumentUrl);
                      const cuMissing = !cu.idDocumentExpiry || !cu.idDocumentUrl;
                      const cuExpired = !!cu.idDocumentExpiry && isIdDocumentExpired(cu.idDocumentExpiry);
                      const cuBlockApprove = cuMissing || cuExpired;
                      return (
                        <div
                          key={cu.uid}
                          className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-bold text-slate-900">{cu.displayName}</p>
                              <p className="text-xs text-slate-500">
                                {cu.email || cu.uid} · {cu.province}
                              </p>
                            </div>
                            <span
                              className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                                cu.kycStatus === 'Verificado'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : cu.kycStatus === 'Rejeitado'
                                    ? 'bg-red-100 text-red-700'
                                    : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {cu.kycStatus}
                            </span>
                          </div>
                          <p className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                            <span
                              className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                                cu.idDocumentType === 'Passaporte'
                                  ? 'bg-violet-100 text-violet-800'
                                  : 'bg-sky-100 text-sky-800'
                              }`}
                            >
                              {idDocumentShortLabel(cu.idDocumentType)}
                            </span>
                            <span className="font-mono font-bold text-slate-700">
                              {cu.idDocumentNumber || 'Nº não indicado'}
                            </span>
                            <span
                              className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                                cuBlockApprove ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              Validade: {cu.idDocumentExpiry || 'não indicada'}
                              {cuExpired ? ' (EXPIRADO)' : ''}
                            </span>
                          </p>
                          {cu.proCategories && cu.proCategories.length > 0 && (
                            <p className="mt-1 text-[11px] text-slate-500">
                              Categorias: {cu.proCategories.join(', ')}
                            </p>
                          )}
                          {safeImg && (
                            <img
                              src={safeImg}
                              alt={`${idDocumentShortLabel(cu.idDocumentType)} de ${cu.displayName}`}
                              className="mt-2 max-h-36 w-full rounded-lg border border-slate-200 bg-white object-contain"
                            />
                          )}
                          <div className="mt-3 flex gap-2">
                            <button
                              type="button"
                              disabled={busyId === `fs-${cu.uid}` || cuBlockApprove}
                              title={
                                cuBlockApprove
                                  ? 'Não é possível aprovar: falta o documento ou a validade, ou está expirada.'
                                  : undefined
                              }
                              onClick={() => void handleCloudUserKyc(cu.uid, 'Verificado')}
                              className="flex-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              Aprovar na Nuvem
                            </button>
                            <button
                              type="button"
                              disabled={busyId === `fs-${cu.uid}`}
                              onClick={() => void handleCloudUserKyc(cu.uid, 'Rejeitado')}
                              className="flex-1 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50"
                            >
                              Rejeitar
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ABA 2: GERIR AS 61 ESPECIALIDADES */}
          {tab === 'specialties' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Custo em Moedas das 61 Especialidades
                  </h3>
                  <p className="text-xs text-slate-500">
                    Defina quantas moedas cada profissional gasta para desbloquear um pedido desta
                    área.
                  </p>
                </div>
                <div className="relative w-full sm:w-72">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={specialtySearch}
                    onChange={(e) => setSpecialtySearch(e.target.value)}
                    placeholder="Filtrar especialidade ou categoria..."
                    className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-xs focus:border-[#0052cc] focus:outline-none"
                  />
                </div>
              </div>

              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
                {filteredSpecialties.map((spec) => (
                  <div
                    key={spec.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900">{spec.name}</p>
                      <p className="text-[11px] text-slate-500">{spec.categoryName}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1">
                        <Coins className="h-3.5 w-3.5 text-amber-500" />
                        <input
                          type="number"
                          min={1}
                          max={500}
                          value={coinDrafts[spec.id] ?? spec.unlockCostCoins}
                          onChange={(e) =>
                            setCoinDrafts((prev) => ({
                              ...prev,
                              [spec.id]: Number(e.target.value),
                            }))
                          }
                          className="w-14 text-right text-xs font-bold text-slate-900 focus:outline-none"
                        />
                        <span className="text-[11px] text-slate-400">Moedas</span>
                      </div>
                      <button
                        type="button"
                        disabled={busyId === spec.id}
                        onClick={() => void handleSaveSpecialtyCost(spec.id)}
                        className="rounded-lg bg-[#0052cc] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#003e9c] disabled:opacity-60"
                      >
                        Guardar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ABA 3: REEMBOLSOS & MONITORIZAÇÃO */}
          {tab === 'refunds' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Pedidos Denunciados &amp; Reembolso de Moedas
                </h3>
                <p className="text-xs text-slate-500">
                  Reembolse as moedas gastas pelos profissionais quando um pedido tiver contacto
                  falso ou spam.
                </p>
              </div>

              <div className="space-y-3">
                {leads.map((lead) => (
                  <div
                    key={lead.id}
                    className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4 ${
                      lead.reportedSpam
                        ? 'border-amber-300 bg-amber-50/50'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-slate-900">
                          {lead.service}
                        </span>
                        {lead.reportedSpam && (
                          <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            Denunciado
                          </span>
                        )}
                        {lead.refunded && (
                          <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            Reembolsado
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {lead.clientName} · {lead.phone} · {lead.city} ({lead.bairro})
                      </p>
                      {lead.reportReason && (
                        <p className="mt-1 text-xs font-medium text-amber-900">
                          Motivo: {lead.reportReason}
                        </p>
                      )}
                    </div>

                    {lead.refunded ? (
                      <span className="rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-700">
                        ✓ +{lead.unlockCostCoins ?? 8} Moedas devolvidas
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId === `refund-${lead.id}`}
                        onClick={() => void handleRefundLead(lead.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-60"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Reembolsar {lead.unlockCostCoins ?? 8} Moedas</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {securityEvents.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                    Registo Recente de Eventos de Segurança
                  </h4>
                  <div className="max-h-48 space-y-1.5 overflow-y-auto font-mono text-[11px] text-slate-700">
                    {securityEvents.slice(0, 15).map((ev) => (
                      <div key={ev.id} className="rounded bg-white px-2.5 py-1.5 shadow-xs">
                        <strong>[{ev.type}]</strong> {ev.method} {ev.path} — {ev.reason}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ABA 4: GUIA PASSO A PASSO M-PESA & PUBLICAÇÃO */}
          {tab === 'launch' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-5">
                <h3 className="text-base font-extrabold text-[#0a1f44]">
                  Estado das Integrações em Tempo Real &amp; Publicação Hoje
                </h3>
                <p className="mt-1 text-xs text-slate-600">
                  Assim que colocar as credenciais das operadoras em{' '}
                  <strong>Settings &gt; Secrets</strong>, estes indicadores ficam verdes
                  automaticamente sem alterar código.
                </p>
                <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-xl border border-slate-200 bg-white p-3">
                    <span className="block text-[11px] font-semibold text-slate-500">
                      Vodacom M-Pesa C2B
                    </span>
                    <span
                      className={`mt-1 inline-block rounded px-2 py-0.5 text-xs font-extrabold ${
                        healthStatus.mpesaConfigured
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {healthStatus.mpesaConfigured
                        ? `Ativo (${healthStatus.mpesaEnvironment || 'live'})`
                        : 'Sandbox (aguarda chaves)'}
                    </span>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-3">
                    <span className="block text-[11px] font-semibold text-slate-500">
                      Movitel e-Mola API
                    </span>
                    <span
                      className={`mt-1 inline-block rounded px-2 py-0.5 text-xs font-extrabold ${
                        healthStatus.emolaConfigured
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {healthStatus.emolaConfigured ? 'Ativo' : 'Sandbox (aguarda chaves)'}
                    </span>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-3">
                    <span className="block text-[11px] font-semibold text-slate-500">
                      OTP SMS / WhatsApp
                    </span>
                    <span
                      className={`mt-1 inline-block rounded px-2 py-0.5 text-xs font-extrabold ${
                        healthStatus.otpConfigured
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {healthStatus.otpConfigured
                        ? `Ativo (${healthStatus.otpProvider})`
                        : 'Sandbox (código 1234)'}
                    </span>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-3">
                    <span className="block text-[11px] font-semibold text-slate-500">
                      Gemini IA &amp; Supabase
                    </span>
                    <span
                      className={`mt-1 inline-block rounded px-2 py-0.5 text-xs font-extrabold ${
                        healthStatus.geminiConfigured
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-blue-100 text-[#0052cc]'
                      }`}
                    >
                      {healthStatus.geminiConfigured ? 'Tudo Ativo' : 'Supabase Ativo'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <span className="inline-block rounded bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-700">
                    Passo 1 · Pagamentos M-Pesa / e-Mola
                  </span>
                  <h4 className="mt-2 text-sm font-extrabold text-slate-900">
                    Obter e Guardar Chaves de Comerciante
                  </h4>
                  <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-xs text-slate-600">
                    <li>
                      Aceda ao <strong>Vodacom M-Pesa Developer Portal</strong> e crie uma
                      aplicação C2B para obter <code>MPESA_API_KEY</code>,{' '}
                      <code>MPESA_PUBLIC_KEY</code> e o seu{' '}
                      <code>MPESA_SERVICE_PROVIDER_CODE</code> (ShortCode comercial).
                    </li>
                    <li>
                      Adicione essas variáveis no painel <strong>Settings &gt; Secrets</strong> (ou
                      variáveis de ambiente do servidor) — nunca no código do frontend.
                    </li>
                    <li>
                      Enquanto testa, o endpoint <code>/api/wallet/topup</code> funciona em sandbox;
                      com as chaves reais ativas, processa cobranças ao vivo.
                    </li>
                  </ol>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <span className="inline-block rounded bg-blue-100 px-2 py-0.5 text-[11px] font-bold text-[#0052cc]">
                    Passo 2 · Código no GitHub &amp; Deploy
                  </span>
                  <h4 className="mt-2 text-sm font-extrabold text-slate-900">
                    Colocar o Servidor Node + React no Ar
                  </h4>
                  <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-xs text-slate-600">
                    <li>
                      Exporte/suba este projeto para um repositório privado no{' '}
                      <strong>GitHub</strong> (o ficheiro <code>.gitignore</code> já protege{' '}
                      <code>.env</code> e dados locais).
                    </li>
                    <li>
                      Publique em <strong>Google Cloud Run</strong>, <strong>Render</strong> ou{' '}
                      <strong>Railway</strong> com:
                      <br />• Build: <code>npm run build</code>
                      <br />• Start: <code>npm start</code>
                      <br />• Env: <code>NODE_ENV=production</code>,{' '}
                      <code>GEMINI_API_KEY</code> e <code>APP_URL=https://seudominio.co.mz</code>
                    </li>
                  </ol>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <span className="inline-block rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                    Passo 3 · Domínio &amp; Login Google
                  </span>
                  <h4 className="mt-2 text-sm font-extrabold text-slate-900">
                    Autorizar o Domínio para Login Google
                  </h4>
                  <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-xs text-slate-600">
                    <li>
                      Aponte o DNS do seu domínio (<code>tafeito.co.mz</code> ou{' '}
                      <code>tafeito.com</code>) via CNAME/A para o seu alojamento.
                    </li>
                    <li>
                      No Supabase (<strong>Authentication &gt; URL Configuration</strong>), defina o <em>Site URL</em> e
                      adicione o novo domínio em <em>Redirect URLs</em> para o login Google funcionar.
                    </li>
                  </ol>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <span className="inline-block rounded bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                    Passo 4 · Operação Diária
                  </span>
                  <h4 className="mt-2 text-sm font-extrabold text-slate-900">
                    Checklist Antes de Divulgar Clientes
                  </h4>
                  <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs text-slate-600">
                    <li>
                      Valide os BIs dos primeiros técnicos aqui na aba{' '}
                      <strong>Aprovar identidades</strong> antes de abrir anúncios.
                    </li>
                    <li>
                      Ajuste o valor em moedas das <strong>61 Especialidades</strong> conforme a
                      procura em Maputo, Matola, Beira e Nampula.
                    </li>
                    <li>
                      Ative também <strong>SMS/WhatsApp OTP</strong> (Africa&apos;s Talking ou
                      Twilio) quando o volume de pedidos crescer.
                    </li>
                  </ul>
                  <a
                    href="https://supabase.com/dashboard/project/_/auth/url-configuration"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-[#0052cc] hover:underline"
                  >
                    <span>Abrir URLs de Redirecionamento no Supabase</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
