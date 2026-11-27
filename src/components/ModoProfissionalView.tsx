import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BadgeCheck,
  Bell,
  Briefcase,
  CheckCircle2,
  Clock,
  Coins,
  FileCheck2,
  Flag,
  History,
  Lock,
  MessageCircle,
  Power,
  ShieldAlert,
  Sparkles,
  Star,
  User,
  Wallet,
} from 'lucide-react';
import { COIN_PACKAGES, MOZ_HIERARCHICAL_LOCATIONS } from '../data/dajeitoData';
import { formatIsoDatePt, FullCalendarPicker } from './FullCalendarPicker';
import {
  sanitizeExternalUrl,
  sanitizeImageDataUrl,
  validateBiDataUrl,
  validateBiImageFile,
} from '../utils/security';
import type {
  BusinessConfig,
  CoinTransaction,
  KycStatus,
  LeadItem,
  ProNotificationItem,
  WalletTransaction,
} from '../types/dajeito';

export type AvailabilityMode = 'NOW' | 'TODAY' | 'PAUSE_TOMORROW' | 'OFFLINE';

interface ModoProfissionalViewProps {
  profileName: string;
  profileFullName: string;
  proBio: string;
  availability: AvailabilityMode;
  walletBalanceMzn: number;
  coinsBalance: number;
  kycStatus: KycStatus;
  idDocumentUrl: string;
  leads: LeadItem[];
  walletTransactions: WalletTransaction[];
  coinTransactions: CoinTransaction[];
  businessConfig: BusinessConfig;
  ratingAvg: number;
  statusBanner: string | null;
  proMatchingProvinces: string[];
  proNotificationsEnabled: boolean;
  notifications: ProNotificationItem[];
  onChangeAvailability: (next: AvailabilityMode) => void;
  onBackToClient: () => void;
  onOpenTopup: (amount: number) => void;
  onUnlockLead: (leadId: string) => void;
  onCompleteLead: (leadId: string) => void;
  onReportLead: (leadId: string, reason: string) => void;
  onUploadBi: (dataUrl: string) => void;
  onSaveProProfile: (fullName: string, bio: string) => void;
  onSaveMatchingPreferences: (provinces: string[], notificationsEnabled: boolean) => void;
  onMarkNotificationsRead: () => void;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  const local = digits.startsWith('258') ? digits.slice(3) : digits;
  const prefix = local.slice(0, 2) || '84';
  return `+258 ${prefix} *** ****`;
}

function buildWhatsAppUrl(lead: LeadItem): string {
  const digits = lead.phone.replace(/\D/g, '');
  const msisdn = digits.startsWith('258') ? digits : `258${digits}`;
  const msg = `Olá ${lead.clientName}, recebi o seu pedido de "${lead.service}" em ${lead.bairro} (${lead.city}) na TáFeito. Podemos combinar o orçamento?`;
  return `https://wa.me/${msisdn}?text=${encodeURIComponent(msg)}`;
}

const AVAILABILITY_META: Record<
  AvailabilityMode,
  { title: string; subtitle: string }
> = {
  NOW: {
    title: 'Disponível agora',
    subtitle: 'A receber pedidos em tempo real na sua zona.',
  },
  TODAY: {
    title: 'Só hoje',
    subtitle: 'Visível apenas para pedidos urgentes no dia de hoje.',
  },
  PAUSE_TOMORROW: {
    title: 'Indisponível até amanhã',
    subtitle: 'Pausa temporária até às 07:00',
  },
  OFFLINE: {
    title: 'Offline',
    subtitle: 'Não está a receber novos pedidos neste momento.',
  },
};

export const ModoProfissionalView: React.FC<ModoProfissionalViewProps> = ({
  profileName,
  profileFullName,
  proBio,
  availability,
  walletBalanceMzn,
  coinsBalance,
  kycStatus,
  idDocumentUrl,
  leads,
  walletTransactions,
  coinTransactions,
  businessConfig,
  ratingAvg,
  statusBanner,
  proMatchingProvinces,
  proNotificationsEnabled,
  notifications,
  onChangeAvailability,
  onBackToClient,
  onOpenTopup,
  onUnlockLead,
  onCompleteLead,
  onReportLead,
  onUploadBi,
  onSaveProProfile,
  onSaveMatchingPreferences,
  onMarkNotificationsRead,
}) => {
  const [subTab, setSubTab] = useState<'inicio' | 'trabalhos' | 'carteira' | 'historico' | 'perfil'>('inicio');
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [biError, setBiError] = useState<string | null>(null);
  const [bioDraft, setBioDraft] = useState(proBio);
  const [nameDraft, setNameDraft] = useState(profileFullName);
  const [profileSavedNote, setProfileSavedNote] = useState<string | null>(null);
  const [matchingOnly, setMatchingOnly] = useState(false);
  const [showNotifPanel, setShowNotifPanel] = useState(false);
  const [provincesDraft, setProvincesDraft] = useState<string[]>(proMatchingProvinces);
  const [notifEnabledDraft, setNotifEnabledDraft] = useState<boolean>(proNotificationsEnabled);
  const [calendarDateView, setCalendarDateView] = useState<string>('');
  const [blockedDates, setBlockedDates] = useState<string[]>([]);

  const unreadNotifsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const isLeadMatch = (lead: LeadItem): boolean => {
    if (proMatchingProvinces.length === 0) return true;
    const prov = (lead.province || lead.city || '').toLowerCase();
    return proMatchingProvinces.some((p) => prov.includes(p.toLowerCase()));
  };

  const matchedLeads = useMemo(
    () => leads.filter((l) => isLeadMatch(l)),
    [leads, proMatchingProvinces]
  );

  const displayedLeads = matchingOnly ? matchedLeads : leads;

  const isOnline = availability === 'NOW' || availability === 'TODAY';
  const activeJobs = useMemo(
    () => leads.filter((l) => l.unlocked && l.status !== 'completed'),
    [leads]
  );
  const completedJobsCount = useMemo(
    () => leads.filter((l) => l.status === 'completed').length,
    [leads]
  );
  const accumulatedEarningsMzn = useMemo(() => {
    const base = 5110;
    return base + completedJobsCount * 650;
  }, [completedJobsCount]);

  const handleBiFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBiError(null);
    const fileErr = validateBiImageFile(file);
    if (fileErr) {
      setBiError(fileErr);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const dataErr = validateBiDataUrl(result);
      if (dataErr) {
        setBiError(dataErr);
        return;
      }
      onUploadBi(result);
      setProfileSavedNote(
        'BI enviado para análise externa da equipa TáFeito. A validação de cadastro não é autónoma.'
      );
    };
    reader.readAsDataURL(file);
  };

  const renderLeadCard = (lead: LeadItem) => {
    const unlocksCount = lead.unlocksCount ?? (lead.unlocked ? 1 : 0);
    const maxUnlocks = lead.maxUnlocks ?? 3;
    const isFull = lead.status === 'full' || unlocksCount >= maxUnlocks;
    const costCoins = lead.unlockCostCoins ?? 8;

    return (
      <div
        key={lead.id}
        className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-md bg-blue-50 px-2.5 py-1 text-xs font-bold text-[#003e9c]">
              {lead.service}
            </span>
            <div className="flex items-center gap-2">
              <span
                className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                  lead.status === 'completed'
                    ? 'bg-emerald-50 text-emerald-700'
                    : isFull
                      ? 'bg-red-50 text-red-700'
                      : 'bg-emerald-50 text-emerald-700'
                }`}
              >
                {lead.status === 'completed'
                  ? 'Concluído'
                  : isFull
                    ? 'Esgotado (3/3)'
                    : `${unlocksCount}/${maxUnlocks} desbloqueios`}
              </span>
              <span className="text-xs text-slate-400">{lead.timeAgo}</span>
            </div>
          </div>

          <p className="mb-3 text-sm leading-relaxed text-slate-700">{lead.description}</p>

          <div className="flex flex-wrap gap-2 text-xs text-slate-500">
            <span>
              📍 {lead.province ? `${lead.province} · ` : ''}
              {lead.city} ({lead.bairro})
            </span>
            {typeof lead.gpsAccuracyMeters === 'number' && !lead.unlocked && (
              <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                GPS exato confirmado
              </span>
            )}
            <span>⏱ {lead.urgency}</span>
            {lead.spaceType && <span>🏠 {lead.spaceType}</span>}
            {lead.materialsProvider && <span>🧰 {lead.materialsProvider}</span>}
          </div>
        </div>

        {lead.unlocked ? (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5">
            <div className="mb-1 flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-700">✓ Contacto Desbloqueado</span>
              {lead.reportedSpam && (
                <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                  Denúncia enviada para análise
                </span>
              )}
            </div>
            <div className="text-sm font-bold text-slate-900">{lead.clientName}</div>
            <div className="mt-0.5 font-mono text-sm font-extrabold text-[#003e9c]">
              {lead.phone}
            </div>
            {(lead.addressReference ||
              (typeof lead.latitude === 'number' && typeof lead.longitude === 'number')) && (
              <div className="mt-1.5 space-y-1 text-xs text-slate-700">
                {lead.addressReference && (
                  <p className="font-medium">Referência: {lead.addressReference}</p>
                )}
                {typeof lead.latitude === 'number' && typeof lead.longitude === 'number' && (
                  <a
                    href={sanitizeExternalUrl(
                      `https://www.google.com/maps?q=${lead.latitude},${lead.longitude}`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-[#0052cc] hover:underline"
                  >
                    📍 Abrir localização exata no Mapa ({lead.latitude.toFixed(4)},{' '}
                    {lead.longitude.toFixed(4)})
                  </a>
                )}
              </div>
            )}
            <div className="mt-2.5 flex flex-wrap gap-2">
              <a
                href={sanitizeExternalUrl(buildWhatsAppUrl(lead))}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-700"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>Chamar no WhatsApp</span>
              </a>
              {lead.status !== 'completed' && (
                <button
                  type="button"
                  onClick={() => onCompleteLead(lead.id)}
                  className="rounded-lg border border-emerald-300 bg-white px-3 py-2 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100"
                >
                  Concluir
                </button>
              )}
              {!lead.reportedSpam && (
                <button
                  type="button"
                  onClick={() => setReportingId(reportingId === lead.id ? null : lead.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <Flag className="h-3 w-3" />
                  <span>Denunciar</span>
                </button>
              )}
            </div>
            {reportingId === lead.id && (
              <div className="mt-2.5 flex gap-2">
                <input
                  type="text"
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="Motivo (ex: número falso / não atende)"
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    onReportLead(
                      lead.id,
                      reportReason.trim() || 'Pedido falso / número inválido'
                    );
                    setReportingId(null);
                    setReportReason('');
                  }}
                  className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                >
                  Enviar
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <div>
              <span className="flex items-center gap-1 font-mono text-xs font-semibold text-slate-500">
                <Lock className="h-3 w-3 text-slate-400" />
                {maskPhone(lead.phone)}
              </span>
              <span className="mt-0.5 inline-flex items-center gap-1 text-sm font-extrabold text-amber-600">
                <Coins className="h-3.5 w-3.5" />
                {costCoins} Moedas
              </span>
            </div>
            {isFull ? (
              <span className="rounded-xl bg-slate-100 px-4 py-2.5 text-xs font-bold text-slate-500">
                Esgotado (3/3)
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onUnlockLead(lead.id)}
                className="rounded-xl bg-[#0052cc] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#003e9c]"
              >
                Desbloquear Contacto ({costCoins} Moedas)
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Sub-navegação do Modo Profissional */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'inicio', label: 'Início' },
              { id: 'trabalhos', label: `Trabalhos (${activeJobs.length})` },
              { id: 'carteira', label: 'Carteira' },
              { id: 'historico', label: 'Histórico' },
              { id: 'perfil', label: 'Perfil' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                subTab === item.id
                  ? 'border-b-2 border-[#0052cc] bg-blue-50 text-[#0052cc]'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setShowNotifPanel((prev) => !prev);
              if (!showNotifPanel && unreadNotifsCount > 0) {
                onMarkNotificationsRead();
              }
            }}
            className="relative inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Bell className="h-4 w-4 text-[#0052cc]" />
            <span className="hidden sm:inline">Alertas</span>
            {unreadNotifsCount > 0 && (
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-extrabold text-white">
                {unreadNotifsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onOpenTopup(500)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0052cc] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#003e9c]"
          >
            <Coins className="h-4 w-4 text-amber-300" />
            <span>+ Depositar / Comprar Moedas ({coinsBalance})</span>
          </button>

          <button
            type="button"
            onClick={onBackToClient}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeftRight className="h-4 w-4 text-slate-500" />
            <span>Mudar para modo cliente</span>
          </button>
        </div>
      </div>

      {showNotifPanel && (
        <div className="mb-6 rounded-2xl border border-blue-200 bg-white p-4 shadow-md">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#0052cc]" />
              <h3 className="text-sm font-extrabold text-slate-900">
                Notificações de Matching Automático ({notifications.length})
              </h3>
            </div>
            <div className="flex items-center gap-2">
              {typeof window !== 'undefined' && 'Notification' in window && (
                <button
                  type="button"
                  onClick={() => {
                    void Notification.requestPermission().then((perm) => {
                      if (perm === 'granted') {
                        onSaveMatchingPreferences(provincesDraft, true);
                        setNotifEnabledDraft(true);
                      }
                    });
                  }}
                  className="rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-[#0052cc] hover:bg-blue-100"
                >
                  Ativar alertas no dispositivo
                </button>
              )}
              <button
                type="button"
                onClick={onMarkNotificationsRead}
                className="text-[11px] font-semibold text-slate-500 hover:text-slate-800"
              >
                Marcar como lidas
              </button>
            </div>
          </div>
          {notifications.length === 0 ? (
            <p className="text-xs text-slate-500">Ainda sem novos alertas na sua zona.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {notifications.slice(0, 6).map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    setSubTab('inicio');
                    setShowNotifPanel(false);
                  }}
                  className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:bg-slate-50"
                >
                  <div>
                    <p className="text-xs font-bold text-slate-900">{n.title}</p>
                    <p className="text-[11px] text-slate-500">{n.detail}</p>
                  </div>
                  <span className="shrink-0 text-[10px] font-semibold text-slate-400">
                    {n.createdAtLabel}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Cabeçalho */}
      <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-bold text-[#0052cc]">
              Modo profissional · {profileFullName}
            </p>
            {kycStatus === 'Verificado' ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                <BadgeCheck className="h-3 w-3" />
                Cadastro Verificado
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                <Clock className="h-3 w-3" />
                {kycStatus} (Validação externa)
              </span>
            )}
          </div>
          <h1 className="mt-1 text-3xl font-extrabold text-slate-900">
            {getGreeting()}, {profileName}
          </h1>
        </div>
      </div>

      {/* Cartão de Disponibilidade */}
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center">
        <div className="flex items-center gap-3.5">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
              isOnline
                ? 'border-emerald-200 bg-emerald-50 text-emerald-600'
                : 'border-slate-200 bg-slate-50 text-slate-500'
            }`}
          >
            <Power className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[11px] font-medium text-slate-500">Disponibilidade</span>
            <h2 className="text-base font-extrabold text-slate-900">
              {AVAILABILITY_META[availability].title}
            </h2>
            <p className="text-xs text-slate-500">{AVAILABILITY_META[availability].subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'NOW', label: 'Disponível agora' },
              { id: 'TODAY', label: 'Só hoje' },
              { id: 'PAUSE_TOMORROW', label: 'Pausar até amanhã' },
              { id: 'OFFLINE', label: 'Ficar offline' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeAvailability(opt.id)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                availability === opt.id
                  ? 'bg-[#0052cc] text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Aviso de KYC Pendente (sem auto-aprovação) */}
      {kycStatus !== 'Verificado' && (
        <div className="mb-6 flex flex-col justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-bold">
                Cadastro em análise externa ({kycStatus})
              </p>
              <p className="text-xs text-amber-800">
                A aprovação de BI e validação de conta não são autónomas: aguardam verificação da
                equipa operacional da TáFeito antes de desbloquear contactos.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSubTab('perfil')}
            className="shrink-0 rounded-xl border border-amber-400 bg-white px-3.5 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100"
          >
            Ver / Atualizar BI
          </button>
        </div>
      )}

      {statusBanner && (
        <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800">
          {statusBanner}
        </div>
      )}

      {/* 4 Cartões de Métricas */}
      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Saldo da carteira</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold text-[#0052cc]">
            {walletBalanceMzn} MT
          </p>
          <div className="mt-1 flex items-center justify-between">
            <span className="text-[11px] font-bold text-amber-600">{coinsBalance} Moedas</span>
            <button
              type="button"
              onClick={() => onOpenTopup(500)}
              className="text-xs font-bold text-[#0052cc] hover:underline"
            >
              + Depositar via M-Pesa &rarr;
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Ganhos acumulados</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold text-slate-900">
            {accumulatedEarningsMzn} MT
          </p>
          <p className="mt-1 text-xs text-slate-400">Recebido em M-Pesa/Dinheiro</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Trabalhos ativos</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold text-slate-900">
            {activeJobs.length}
          </p>
          <button
            type="button"
            onClick={() => setSubTab('trabalhos')}
            className="mt-1 text-xs font-bold text-[#0052cc] hover:underline"
          >
            Abrir painel de execução &rarr;
          </button>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Avaliação média</p>
          <p className="mt-1.5 flex items-center gap-1.5 font-mono text-2xl font-extrabold text-slate-900">
            <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
            <span>{ratingAvg.toFixed(1)}</span>
          </p>
          <p className="mt-1 text-xs text-slate-400">Taxa de aceitação 94%</p>
        </div>
      </div>

      {/* ABA INÍCIO: Trabalhos perto de si */}
      {subTab === 'inicio' && (
        <div>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">
                Trabalhos perto de si ({displayedLeads.length})
              </h2>
              <p className="text-xs text-slate-500">
                Matching automático ativo para: {proMatchingProvinces.join(', ') || 'Todo Moçambique'}
              </p>
            </div>
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1">
              <button
                type="button"
                onClick={() => setMatchingOnly(false)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  !matchingOnly ? 'bg-[#0052cc] text-white' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                Todos ({leads.length})
              </button>
              <button
                type="button"
                onClick={() => setMatchingOnly(true)}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  matchingOnly ? 'bg-[#0052cc] text-white' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Sparkles className="h-3 w-3" />
                <span>Compatíveis ({matchedLeads.length})</span>
              </button>
            </div>
          </div>

          {!isOnline ? (
            <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm">
              <h3 className="text-lg font-extrabold text-slate-900">Está atualmente offline</h3>
              <p className="mt-1 text-xs text-slate-500">
                Mude a sua disponibilidade para &ldquo;Disponível agora&rdquo; para aceitar novos
                pedidos.
              </p>
              <button
                type="button"
                onClick={() => onChangeAvailability('NOW')}
                className="mt-5 rounded-xl bg-[#0052cc] px-6 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#003e9c]"
              >
                Ficar disponível agora
              </button>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">{displayedLeads.map(renderLeadCard)}</div>
          )}
        </div>
      )}

      {/* ABA TRABALHOS: Painel de execução */}
      {subTab === 'trabalhos' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-slate-900">
              Painel de Execução (Pedidos Desbloqueados)
            </h2>
          </div>
          {activeJobs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center">
              <Briefcase className="mx-auto mb-2 h-8 w-8 text-slate-400" />
              <p className="text-sm font-bold text-slate-800">Sem trabalhos ativos de momento</p>
              <p className="mt-1 text-xs text-slate-500">
                Volte ao separador &ldquo;Início&rdquo; e desbloqueie um pedido para contactar o
                cliente no WhatsApp.
              </p>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">{activeJobs.map(renderLeadCard)}</div>
          )}
        </div>
      )}

      {/* ABA CARTEIRA */}
      {subTab === 'carteira' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-200 bg-blue-50 p-6">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0052cc]">
                <Wallet className="h-4 w-4" />
                Depositar Meticais &amp; Comprar Moedas
              </p>
              <div className="mt-1 flex flex-wrap items-baseline gap-4">
                <span className="text-3xl font-extrabold text-slate-900">
                  {coinsBalance} Moedas
                </span>
                <span className="font-mono text-lg font-bold text-[#0052cc]">
                  ({walletBalanceMzn} MT disponíveis)
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Deposite em Meticais via M-Pesa, e-Mola ou mKesh para converter em Moedas e aceitar
                novos pedidos de clientes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenTopup(500)}
              className="rounded-xl bg-[#0052cc] px-5 py-3 text-xs font-bold text-white shadow-sm hover:bg-[#003e9c]"
            >
              + Depositar Dinheiro &amp; Comprar Moedas
            </button>
          </div>

          {/* Pacotes de Depósito / Moedas */}
          <div>
            <h3 className="mb-3 text-base font-extrabold text-slate-900">
              Escolha um pacote para depositar e receber Moedas
            </h3>
            <div className="grid gap-4 md:grid-cols-3">
              {COIN_PACKAGES.map((pkg) => (
                <div
                  key={pkg.id}
                  className={`flex flex-col justify-between rounded-2xl border p-5 shadow-sm ${
                    pkg.popular
                      ? 'border-2 border-[#0052cc] bg-blue-50/40'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        {pkg.label}
                      </span>
                      {pkg.popular && (
                        <span className="rounded-full bg-[#0052cc] px-2.5 py-0.5 text-[10px] font-bold text-white">
                          Mais Popular
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex items-baseline gap-2">
                      <span className="text-2xl font-extrabold text-slate-900">
                        {pkg.coins} Moedas
                      </span>
                      <span className="font-mono text-sm font-extrabold text-[#0052cc]">
                        · {pkg.priceMzn.toLocaleString('pt-PT')} MT
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">{pkg.description}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenTopup(pkg.priceMzn)}
                    className={`mt-4 w-full rounded-xl py-2.5 text-xs font-bold transition ${
                      pkg.popular
                        ? 'bg-[#0052cc] text-white hover:bg-[#003e9c]'
                        : 'border border-[#0052cc] bg-white text-[#0052cc] hover:bg-blue-50'
                    }`}
                  >
                    Depositar {pkg.priceMzn.toLocaleString('pt-PT')} MT ({pkg.coins} Moedas)
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Dados Oficiais de Depósito / Suporte TáFeito */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h4 className="text-sm font-extrabold text-slate-900">
              Canais Oficiais TáFeito para Depósito &amp; Confirmação
            </h4>
            <p className="mt-1 text-xs text-slate-600">
              Pode carregar pelo modal M-Pesa / e-Mola / mKesh acima ou enviar comprovativo para a
              nossa equipa caso necessite de ativação assistida imediata:
            </p>
            <div className="mt-3 grid gap-3 text-xs sm:grid-cols-3">
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                <span className="block text-[11px] font-semibold text-slate-500">
                  M-Pesa / e-Mola TáFeito
                </span>
                <span className="font-mono text-sm font-extrabold text-slate-900">
                  +258 {businessConfig.mpesaNumber}
                </span>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                <span className="block text-[11px] font-semibold text-slate-500">
                  Telefone / WhatsApp Suporte
                </span>
                <span className="font-mono text-sm font-extrabold text-slate-900">
                  {businessConfig.supportPhone}
                </span>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                <span className="block text-[11px] font-semibold text-slate-500">
                  E-mail Oficial
                </span>
                <span className="font-semibold text-[#0052cc]">{businessConfig.supportEmail}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ABA HISTÓRICO */}
      {subTab === 'historico' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <History className="h-5 w-5 text-[#0052cc]" />
            <h2 className="text-lg font-extrabold text-slate-900">
              Histórico de Moedas &amp; Movimentos
            </h2>
          </div>
          {coinTransactions.length === 0 && walletTransactions.length === 0 ? (
            <p className="text-sm text-slate-500">Ainda sem movimentos registados.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {coinTransactions.map((ctx) => (
                <div key={ctx.id} className="flex items-center justify-between gap-4 py-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{ctx.label}</p>
                    <p className="text-xs text-slate-500">
                      {ctx.detail} · {ctx.dateLabel}
                    </p>
                  </div>
                  <span
                    className={`font-mono text-sm font-extrabold ${
                      ctx.coinsDelta >= 0 ? 'text-emerald-600' : 'text-slate-700'
                    }`}
                  >
                    {ctx.coinsDelta >= 0 ? `+${ctx.coinsDelta}` : ctx.coinsDelta} Moedas
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ABA PERFIL & BI (KYC sem auto-aprovação) */}
      {subTab === 'perfil' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSaveProProfile(nameDraft, bioDraft);
            setProfileSavedNote('Perfil profissional atualizado com sucesso.');
            setTimeout(() => setProfileSavedNote(null), 3000);
          }}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="flex items-center gap-2">
            <User className="h-5 w-5 text-[#0052cc]" />
            <h2 className="text-lg font-extrabold text-slate-900">
              Perfil Profissional &amp; Bilhete de Identidade (BI)
            </h2>
          </div>

          {profileSavedNote && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              <span>{profileSavedNote}</span>
            </div>
          )}

          {biError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-700">
              {biError}
            </div>
          )}

          <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <FileCheck2 className="h-5 w-5 text-[#0052cc]" />
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    Bilhete de Identidade (BI) · Estado: {kycStatus}
                  </p>
                  <p className="text-xs text-slate-600">
                    A aprovação de novos documentos é realizada exclusivamente pela equipa externa da
                    TáFeito (não há aprovação autónoma no aplicativo).
                  </p>
                </div>
              </div>
              <label className="cursor-pointer rounded-lg bg-[#0052cc] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#003e9c]">
                Enviar / Atualizar BI
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={handleBiFileChange}
                />
              </label>
            </div>
            {sanitizeImageDataUrl(idDocumentUrl) && (
              <img
                src={sanitizeImageDataUrl(idDocumentUrl)}
                alt="Bilhete de Identidade anexado"
                className="mt-3 max-h-48 rounded-lg border border-slate-200 bg-white object-contain"
              />
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Nome completo</label>
              <input
                type="text"
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Estado da Conta
              </label>
              <input
                type="text"
                readOnly
                value={kycStatus}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-bold text-slate-700"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Apresentação e especialidades
            </label>
            <textarea
              rows={3}
              value={bioDraft}
              onChange={(e) => setBioDraft(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
            />
          </div>

          {/* Matching Automático por Província & Notificações */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Zonas de Matching Automático &amp; Alertas
                </h3>
                <p className="text-xs text-slate-500">
                  Selecione as províncias onde aceita pedidos para receber notificações automáticas.
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={notifEnabledDraft}
                  onChange={(e) => setNotifEnabledDraft(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#0052cc]"
                />
                <span>Alertas em tempo real</span>
              </label>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {MOZ_HIERARCHICAL_LOCATIONS.map((node) => {
                const selected = provincesDraft.includes(node.province);
                return (
                  <button
                    key={node.province}
                    type="button"
                    onClick={() => {
                      setProvincesDraft((prev) =>
                        selected
                          ? prev.filter((p) => p !== node.province)
                          : [...prev, node.province]
                      );
                    }}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                      selected
                        ? 'bg-[#0052cc] text-white'
                        : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {node.province}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Calendário Completo de Disponibilidade */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <h3 className="text-sm font-extrabold text-slate-900">
              Calendário Completo de Agenda
            </h3>
            <p className="mb-3 text-xs text-slate-500">
              Navegue por qualquer mês para consultar a sua agenda ou marcar datas indisponíveis.
            </p>
            <div className="grid gap-4 md:grid-cols-2">
              <FullCalendarPicker
                compact
                label="Agenda Mensal"
                value={calendarDateView}
                onChange={(iso) => setCalendarDateView(iso)}
              />
              <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
                <div>
                  <p className="font-bold text-slate-900">
                    {calendarDateView
                      ? `Dia selecionado: ${formatIsoDatePt(calendarDateView)}`
                      : 'Selecione um dia no calendário ao lado'}
                  </p>
                  <p className="mt-1 text-slate-500">
                    {calendarDateView
                      ? blockedDates.includes(calendarDateView)
                        ? 'Este dia está marcado como Indisponível na sua agenda.'
                        : 'Este dia está Livre para aceitar novos serviços.'
                      : 'Pode bloquear feriados, viagens ou dias lotados com total liberdade.'}
                  </p>
                  {blockedDates.length > 0 && (
                    <div className="mt-3">
                      <span className="block text-[11px] font-bold text-slate-600">
                        Datas bloqueadas ({blockedDates.length}):
                      </span>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {blockedDates.map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() =>
                              setBlockedDates((prev) => prev.filter((item) => item !== d))
                            }
                            className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
                          >
                            {formatIsoDatePt(d)} ✕
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                {calendarDateView && (
                  <button
                    type="button"
                    onClick={() => {
                      setBlockedDates((prev) =>
                        prev.includes(calendarDateView)
                          ? prev.filter((d) => d !== calendarDateView)
                          : [...prev, calendarDateView]
                      );
                    }}
                    className={`mt-3 rounded-lg px-3 py-2 text-xs font-bold transition ${
                      blockedDates.includes(calendarDateView)
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                    }`}
                  >
                    {blockedDates.includes(calendarDateView)
                      ? 'Liberar esta data'
                      : 'Marcar data como Indisponível'}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                onSaveMatchingPreferences(provincesDraft, notifEnabledDraft);
                setProfileSavedNote('Zonas de matching e alertas guardados com sucesso.');
                setTimeout(() => setProfileSavedNote(null), 3000);
              }}
              className="rounded-xl border border-[#0052cc] bg-white px-4 py-2.5 text-xs font-bold text-[#0052cc] hover:bg-blue-50"
            >
              Guardar Matching
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#0052cc] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#003e9c]"
            >
              Guardar Perfil
            </button>
          </div>
        </form>
      )}
    </section>
  );
};
