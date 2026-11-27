import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  Coins,
  FileCheck2,
  Flag,
  History,
  Lock,
  MessageCircle,
  Settings,
  ShieldAlert,
} from 'lucide-react';
import { ModoEmpresaRecruitment } from './ModoEmpresaRecruitment';
import {
  sanitizeExternalUrl,
  sanitizeImageDataUrl,
  validateBiDataUrl,
  validateBiImageFile,
} from '../utils/security';
import type {
  ApplicationStatus,
  BusinessConfig,
  CoinTransaction,
  CompanyJobVacancy,
  JobApplication,
  KycStatus,
  LeadItem,
  WalletTransaction,
} from '../types/dajeito';

interface EmpresaDashboardProps {
  walletBalanceMzn: number;
  coinsBalance: number;
  kycStatus: KycStatus;
  idDocumentUrl: string;
  leads: LeadItem[];
  transactions: WalletTransaction[];
  coinTransactions: CoinTransaction[];
  businessConfig: BusinessConfig;
  companyVacancies: CompanyJobVacancy[];
  jobApplications: JobApplication[];
  statusBanner: string | null;
  onBackToClient: () => void;
  onOpenTopup: (amount: number) => void;
  onUnlockLead: (leadId: string) => void;
  onReportLead: (leadId: string, reason: string) => void;
  onUploadBi: (dataUrl: string) => void;
  onSaveBusinessConfig: (next: BusinessConfig) => void;
  onPublishVacancy: (vacancy: CompanyJobVacancy) => void;
  onToggleVacancyStatus: (vacancyId: string) => void;
  onSubmitApplication: (application: JobApplication) => void;
  onUpdateApplicationStatus: (
    applicationId: string,
    status: ApplicationStatus,
    interviewDate?: string
  ) => void;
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
  const msg = `Olá ${lead.clientName}, recebemos o seu pedido de "${lead.service}" em ${lead.bairro} (${lead.city}) na plataforma TáFeito. Podemos enviar o orçamento?`;
  return `https://wa.me/${msisdn}?text=${encodeURIComponent(msg)}`;
}

export const EmpresaDashboard: React.FC<EmpresaDashboardProps> = ({
  walletBalanceMzn,
  coinsBalance,
  kycStatus,
  idDocumentUrl,
  leads,
  transactions,
  coinTransactions,
  businessConfig,
  companyVacancies,
  jobApplications,
  statusBanner,
  onBackToClient,
  onOpenTopup,
  onUnlockLead,
  onReportLead,
  onUploadBi,
  onSaveBusinessConfig,
  onPublishVacancy,
  onToggleVacancyStatus,
  onSubmitApplication,
  onUpdateApplicationStatus,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'leads' | 'vagas' | 'history' | 'dados'>('vagas');
  const [configDraft, setConfigDraft] = useState<BusinessConfig>(businessConfig);
  const [savedNote, setSavedNote] = useState<string | null>(null);
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [biError, setBiError] = useState<string | null>(null);

  useEffect(() => {
    setConfigDraft(businessConfig);
  }, [businessConfig]);

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveBusinessConfig(configDraft);
    setSavedNote('Dados da empresa guardados com sucesso.');
    setTimeout(() => setSavedNote(null), 3000);
  };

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
      setSavedNote(
        'BI anexado! Estado definido como Pendente para validação externa pela equipa TáFeito.'
      );
    };
    reader.readAsDataURL(file);
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header do Painel da Empresa */}
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
        <div>
          <button
            type="button"
            onClick={onBackToClient}
            className="mb-1 inline-block text-xs font-semibold text-[#0052cc] hover:underline"
          >
            &larr; Voltar à página de clientes
          </button>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-extrabold text-slate-900">
              Painel da Empresa — TáFeito
            </h1>
            {kycStatus === 'Verificado' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                <BadgeCheck className="h-3.5 w-3.5" />
                Verificado
              </span>
            )}
            {kycStatus === 'Pendente' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700">
                <Clock className="h-3.5 w-3.5" />
                Pendente (KYC)
              </span>
            )}
            {kycStatus === 'Rejeitado' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-bold text-red-700">
                <ShieldAlert className="h-3.5 w-3.5" />
                BI Rejeitado
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500">
            Veja os pedidos disponíveis, gaste moedas e chame os clientes direto no WhatsApp.
          </p>
        </div>

        {/* Saldo da Empresa (Moedas + Carteira MZN) */}
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-blue-200 bg-blue-50 px-5 py-3">
          <div>
            <span className="block text-xs text-slate-500">Saldo de Moedas</span>
            <span className="inline-flex items-center gap-1.5 text-2xl font-extrabold text-amber-600">
              <Coins className="h-5 w-5" />
              {coinsBalance} Moedas
            </span>
            <span className="block text-[11px] font-semibold text-slate-500">
              Carteira: {walletBalanceMzn} MT
            </span>
          </div>
          <button
            type="button"
            onClick={() => onOpenTopup(500)}
            className="rounded-lg bg-[#0052cc] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#003e9c]"
          >
            + Comprar Moedas (M-Pesa / e-Mola)
          </button>
        </div>
      </div>

      {/* Aviso de KYC Pendente / Rejeitado */}
      {kycStatus !== 'Verificado' && (
        <div className="mb-6 flex flex-col justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-bold">
                {kycStatus === 'Pendente'
                  ? 'Conta Pendente de Verificação (BI)'
                  : 'BI Rejeitado — Atualize o documento'}
              </p>
              <p className="text-xs text-amber-800">
                Profissionais e empresas pendentes não podem desbloquear contactos até validação
                externa do BI pela equipa operacional da TáFeito (sem auto-aprovação).
              </p>
            </div>
          </div>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={() => setActiveSubTab('dados')}
              className="rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
            >
              Anexar BI
            </button>
          </div>
        </div>
      )}

      {statusBanner && (
        <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {statusBanner}
        </div>
      )}

      {/* Sub-tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveSubTab('leads')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
            activeSubTab === 'leads'
              ? 'bg-[#0052cc] text-white'
              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Building2 className="h-3.5 w-3.5" />
          <span>Pedidos Disponíveis ({leads.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('vagas')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
            activeSubTab === 'vagas'
              ? 'bg-[#0052cc] text-white'
              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Briefcase className="h-3.5 w-3.5" />
          <span>Modo Empresa · Vagas ({companyVacancies.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('history')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
            activeSubTab === 'history'
              ? 'bg-[#0052cc] text-white'
              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          <History className="h-3.5 w-3.5" />
          <span>Carteira de Moedas &amp; Histórico ({coinTransactions.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('dados')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
            activeSubTab === 'dados'
              ? 'bg-[#0052cc] text-white'
              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Settings className="h-3.5 w-3.5" />
          <span>Perfil, BI (KYC) &amp; Dados</span>
        </button>
      </div>

      {activeSubTab === 'vagas' && (
        <ModoEmpresaRecruitment
          companyDefaultName={businessConfig.mpesaHolderName}
          vacancies={companyVacancies}
          applications={jobApplications}
          onPublishVacancy={onPublishVacancy}
          onToggleVacancyStatus={onToggleVacancyStatus}
          onSubmitApplication={onSubmitApplication}
          onUpdateApplicationStatus={onUpdateApplicationStatus}
          onBackToClient={onBackToClient}
        />
      )}

      {activeSubTab === 'leads' && (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-slate-800">Pedidos recentes perto de si</h2>
            <span className="text-xs text-slate-500">
              Limite máximo: 3 profissionais por pedido · Telefone oculto até desbloquear
            </span>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {leads.map((lead) => {
              const unlocksCount = lead.unlocksCount ?? (lead.unlocked ? 1 : 0);
              const maxUnlocks = lead.maxUnlocks ?? 3;
              const isFull = lead.status === 'full' || unlocksCount >= maxUnlocks;
              const costCoins = lead.unlockCostCoins ?? 8;

              return (
                <div
                  key={lead.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <div>
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-md bg-blue-50 px-2.5 py-1 text-xs font-bold text-[#003e9c]">
                        {lead.service}
                      </span>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                            isFull
                              ? 'bg-red-50 text-red-700'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {isFull ? 'Esgotado (3/3)' : `${unlocksCount}/${maxUnlocks} desbloqueios`}
                        </span>
                        <span className="text-xs text-slate-400">{lead.timeAgo}</span>
                      </div>
                    </div>

                    <p className="mb-3 text-sm leading-relaxed text-slate-700">
                      {lead.description}
                    </p>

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
                        <span className="text-xs font-bold text-emerald-700">
                          ✓ Contacto Desbloqueado
                        </span>
                        {lead.refunded ? (
                          <span className="rounded bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-[#0052cc]">
                            Moedas reembolsadas
                          </span>
                        ) : lead.reportedSpam ? (
                          <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            Denunciado (aguarda reembolso)
                          </span>
                        ) : null}
                      </div>
                      <div className="text-sm font-bold text-slate-900">{lead.clientName}</div>
                      <div className="mt-0.5 font-mono text-sm font-extrabold text-[#003e9c]">
                        {lead.phone}
                      </div>
                      {(lead.addressReference ||
                        (typeof lead.latitude === 'number' &&
                          typeof lead.longitude === 'number')) && (
                        <div className="mt-1.5 space-y-1 text-xs text-slate-700">
                          {lead.addressReference && (
                            <p className="font-medium">Referência: {lead.addressReference}</p>
                          )}
                          {typeof lead.latitude === 'number' &&
                            typeof lead.longitude === 'number' && (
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
                        {!lead.reportedSpam && !lead.refunded && (
                          <button
                            type="button"
                            onClick={() =>
                              setReportingId(reportingId === lead.id ? null : lead.id)
                            }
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
            })}
          </div>
        </>
      )}

      {activeSubTab === 'history' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
                Carteira de Moedas
              </p>
              <p className="mt-1 text-3xl font-extrabold text-slate-900">
                {coinsBalance} Moedas
              </p>
              <p className="mt-1 text-xs text-slate-600">
                50 Moedas = 250 MT · 120 Moedas = 500 MT · 300 Moedas = 1.000 MT
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenTopup(500)}
              className="rounded-xl bg-[#0052cc] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#003e9c]"
            >
              Comprar Pacote de Moedas
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-lg font-bold text-slate-900">
              Histórico de Moedas &amp; Carteira
            </h2>
            {coinTransactions.length === 0 && transactions.length === 0 ? (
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
        </div>
      )}

      {activeSubTab === 'dados' && (
        <form
          onSubmit={handleSaveConfig}
          className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div>
            <h2 className="mb-1 text-lg font-bold text-slate-900">
              Verificação KYC (Bilhete de Identidade) &amp; Dados da Empresa
            </h2>
            <p className="text-xs text-slate-500">
              Anexe o BI para obter o selo <strong>Verificado</strong> e libertar o desbloqueio de
              pedidos.
            </p>
          </div>

          {savedNote && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              <span>{savedNote}</span>
            </div>
          )}

          {biError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {biError}
            </div>
          )}

          {/* Upload de BI (KYC) */}
          <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <FileCheck2 className="h-5 w-5 text-[#0052cc]" />
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    Bilhete de Identidade (BI) · Estado: {kycStatus}
                  </p>
                  <p className="text-xs text-slate-600">
                    Ao enviar um novo BI, a conta aguarda análise externa pela equipa TáFeito (a
                    aprovação não é autónoma).
                  </p>
                </div>
              </div>
              <label className="cursor-pointer rounded-lg bg-[#0052cc] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#003e9c]">
                Carregar / Atualizar BI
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
                alt="Documento BI anexado"
                className="mt-3 max-h-48 rounded-lg border border-slate-200 bg-white object-contain"
              />
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Nome da Empresa
              </label>
              <input
                type="text"
                value={configDraft.mpesaHolderName}
                onChange={(e) =>
                  setConfigDraft((prev) => ({ ...prev, mpesaHolderName: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">NUIT</label>
              <input
                type="text"
                value={configDraft.nuit}
                onChange={(e) => setConfigDraft((prev) => ({ ...prev, nuit: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Telemóvel de Apoio / WhatsApp
              </label>
              <input
                type="text"
                value={configDraft.supportPhone}
                onChange={(e) =>
                  setConfigDraft((prev) => ({ ...prev, supportPhone: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                E-mail Comercial
              </label>
              <input
                type="email"
                value={configDraft.supportEmail}
                onChange={(e) =>
                  setConfigDraft((prev) => ({ ...prev, supportEmail: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Número M-Pesa / Entidade
              </label>
              <input
                type="text"
                value={configDraft.mpesaNumber}
                onChange={(e) =>
                  setConfigDraft((prev) => ({ ...prev, mpesaNumber: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Endereço</label>
              <input
                type="text"
                value={configDraft.officeAddress}
                onChange={(e) =>
                  setConfigDraft((prev) => ({ ...prev, officeAddress: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-xl bg-[#0052cc] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#003e9c]"
            >
              Guardar Dados da Empresa
            </button>
          </div>
        </form>
      )}
    </section>
  );
};
