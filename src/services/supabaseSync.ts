import { handleDbError, OperationType, supabase, type AppUser } from '../supabase';
import type {
  ApplicationStatus,
  CoinTransaction,
  CompanyJobVacancy,
  JobApplication,
  KycStatus,
  IdDocumentType,
  LeadItem,
  LeadReview,
  MobileWalletProvider,
  WalletTransaction,
} from '../types/dajeito';

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 128);
  return cleaned || `id-${Date.now()}`;
}

function clamp(value: string | undefined, max: number, fallback = ''): string {
  const str = (value ?? fallback).trim();
  return str.slice(0, max);
}

function maskPhoneForPublic(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  const local = digits.startsWith('258') ? digits.slice(3) : digits;
  const prefix = local.slice(0, 2) || '84';
  return `+258 ${prefix} *** ****`.slice(0, 32);
}

/** Lança erro legível se a operação falhar. */
function ok(error: unknown, op: OperationType, path: string): void {
  if (error) handleDbError(error, op, path);
}

export interface UserBootstrap {
  displayName: string;
  kycStatus: KycStatus;
  availability: string;
  proBio: string;
  walletBalanceMzn: number;
  coinsBalance: number;
  idDocumentUrl: string;
  idDocumentType: IdDocumentType;
  idDocumentNumber: string;
  idDocumentExpiry: string;
  proCategories: string[];
  email: string;
  phone: string;
}

function asDocType(v: unknown): IdDocumentType {
  return v === 'Passaporte' || v === 'DIRE' ? v : 'BI';
}

function asCategories(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 5) : [];
}

type Row = Record<string, unknown>;

async function loadAccount(uid: string): Promise<{ pub: Row | null; priv: Row | null }> {
  const [pub, priv] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
    supabase.from('user_private').select('*').eq('user_id', uid).maybeSingle(),
  ]);
  ok(pub.error, OperationType.GET, 'profiles');
  ok(priv.error, OperationType.GET, 'user_private');
  return { pub: pub.data as Row | null, priv: priv.data as Row | null };
}

/** O perfil e a conta privada são criados por um trigger no Supabase; aqui só lemos. */
export async function ensureUserRecords(user: AppUser): Promise<UserBootstrap> {
  const { pub, priv } = await loadAccount(user.uid);
  const displayName = clamp(user.displayName || user.email.split('@')[0], 100, 'Utilizador TáFeito');
  return {
    displayName: String(pub?.display_name || displayName),
    kycStatus: (pub?.kyc_status as KycStatus) || 'Pendente',
    availability: String(pub?.availability || 'NOW'),
    proBio: String(pub?.pro_bio || 'Prestador de serviços registado na plataforma TáFeito.'),
    walletBalanceMzn: Number(priv?.wallet_balance_mzn ?? 0),
    coinsBalance: Number(priv?.coins_balance ?? 60),
    idDocumentUrl: String(priv?.id_document_url || ''),
    idDocumentType: asDocType(priv?.id_document_type),
    idDocumentNumber: String(priv?.id_document_number || ''),
    idDocumentExpiry: String(priv?.id_document_expiry || ''),
    proCategories: asCategories(pub?.pro_categories),
    email: String(priv?.email || user.email),
    phone: String(priv?.phone || ''),
  };
}

export async function updateUserAvailabilityInDb(uid: string, availability: string): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({
      availability: ['NOW', 'TODAY', 'PAUSE_TOMORROW', 'OFFLINE'].includes(availability) ? availability : 'NOW',
    })
    .eq('id', uid);
  ok(error, OperationType.UPDATE, `profiles/${uid}`);
}

export async function updateUserProfileInDb(uid: string, displayName: string, proBio: string): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ display_name: clamp(displayName, 100, 'Profissional'), pro_bio: clamp(proBio, 500) })
    .eq('id', uid);
  ok(error, OperationType.UPDATE, `profiles/${uid}`);
}

export async function saveProCategoriesInDb(uid: string, categories: string[]): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ pro_categories: asCategories(categories) })
    .eq('id', uid);
  ok(error, OperationType.UPDATE, `profiles/${uid}`);
}

export async function uploadBiInDb(
  uid: string,
  idDocumentUrl: string,
  idDocumentType: IdDocumentType = 'BI',
  idDocumentNumber = '',
  idDocumentExpiry = ''
): Promise<void> {
  const { error } = await supabase
    .from('user_private')
    .update({
      id_document_url: idDocumentUrl.slice(0, 400000),
      id_document_type: asDocType(idDocumentType),
      id_document_number: idDocumentNumber.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20),
      id_document_expiry: idDocumentExpiry || null,
    })
    .eq('user_id', uid);
  ok(error, OperationType.UPDATE, `user_private/${uid}`);
}

export async function createLeadInDb(uid: string, lead: LeadItem): Promise<void> {
  const leadId = sanitizeId(lead.id);
  const { error: leadError } = await supabase.from('leads').insert({
    id: leadId,
    author_uid: uid,
    service_name: clamp(lead.service, 120, 'Serviço Geral'),
    specialty_id: clamp(lead.specialtyId, 32, 'sp-1-1'),
    description: clamp(lead.description, 1000, 'Pedido enviado via TáFeito.'),
    province: clamp(lead.province || lead.city, 60, 'Maputo Cidade'),
    city: clamp(lead.city, 80, 'Maputo Cidade'),
    bairro: clamp(lead.bairro, 80, 'Centro'),
    space_type: lead.spaceType || 'Casa',
    materials_provider: lead.materialsProvider || 'Profissional fornece',
    urgency: clamp(lead.urgency, 60, 'Urgente'),
    preferred_date: lead.preferredDate ? clamp(lead.preferredDate, 20) : null,
    preferred_time_slot: lead.preferredTimeSlot ? clamp(lead.preferredTimeSlot, 40) : null,
    masked_phone: maskPhoneForPublic(lead.phone),
    unlock_cost: Math.max(0, Math.min(10000, lead.unlockCost)),
    unlock_cost_coins: Math.max(1, Math.min(500, lead.unlockCostCoins ?? 8)),
    unlocks_count: 0,
    max_unlocks: 3,
    status: 'open',
    reported_spam: false,
  });
  ok(leadError, OperationType.CREATE, `leads/${leadId}`);

  const { error: contactError } = await supabase.from('lead_contacts').insert({
    lead_id: leadId,
    author_uid: uid,
    client_name: clamp(lead.clientName, 100, 'Cliente'),
    phone: clamp(lead.phone, 30, '+258 84 000 0000'),
    address_reference: lead.addressReference ? clamp(lead.addressReference, 160) : null,
    latitude: typeof lead.latitude === 'number' ? lead.latitude : null,
    longitude: typeof lead.longitude === 'number' ? lead.longitude : null,
    gps_accuracy_meters: typeof lead.gpsAccuracyMeters === 'number' ? lead.gpsAccuracyMeters : null,
  });
  ok(contactError, OperationType.CREATE, `lead_contacts/${leadId}`);
}

/**
 * Desbloqueia o contacto. O desconto das moedas, o registo e o limite de 3
 * profissionais são feitos de forma atómica no servidor (função unlock_lead).
 */
export async function unlockLeadInDb(params: {
  uid: string;
  proName: string;
  lead: LeadItem;
  coinTx: CoinTransaction;
  nextCoinsBalance?: number;
}): Promise<{ clientName: string; phone: string } | null> {
  const leadId = sanitizeId(params.lead.id);
  const { data, error } = await supabase.rpc('unlock_lead', {
    p_lead_id: leadId,
    p_tx_id: sanitizeId(params.coinTx.id),
    p_label: clamp(params.coinTx.label, 100, 'Desbloqueio de Contacto'),
    p_detail: clamp(params.coinTx.detail, 240, params.lead.service),
  });
  ok(error, OperationType.WRITE, `unlock_lead/${leadId}`);
  const row = (Array.isArray(data) ? data[0] : data) as { client_name?: string; phone?: string } | undefined;
  if (!row) return null;
  return {
    clientName: String(row.client_name || params.lead.clientName),
    phone: String(row.phone || params.lead.phone),
  };
}

export async function reportLeadSpamInDb(leadId: string): Promise<void> {
  const { error } = await supabase.rpc('report_lead_spam', { p_lead_id: sanitizeId(leadId) });
  ok(error, OperationType.UPDATE, `leads/${leadId}`);
}

export async function createVacancyInDb(uid: string, vacancy: CompanyJobVacancy): Promise<void> {
  const vacancyId = sanitizeId(vacancy.id);
  const { error } = await supabase.from('vacancies').insert({
    id: vacancyId,
    owner_uid: uid,
    company_name: clamp(vacancy.companyName, 120, 'Empresa'),
    title: clamp(vacancy.title, 120, 'Vaga'),
    province: clamp(vacancy.province, 60, 'Maputo Cidade'),
    city_zone: clamp(vacancy.cityZone, 80, 'Centro'),
    duration: clamp(vacancy.duration, 60, 'Tempo Inteiro'),
    min_experience: clamp(vacancy.minExperience, 60, '1 ano'),
    contract_type: vacancy.contractType,
    salary_mzn: clamp(vacancy.salaryMzn, 60, 'A combinar'),
    description: clamp(vacancy.description, 1200, 'Oportunidade publicada na TáFeito.'),
    status: vacancy.status,
  });
  ok(error, OperationType.CREATE, `vacancies/${vacancyId}`);
}

export async function toggleVacancyStatusInDb(
  vacancyId: string,
  nextStatus: 'Aberta' | 'Encerrada'
): Promise<void> {
  const { error } = await supabase.from('vacancies').update({ status: nextStatus }).eq('id', sanitizeId(vacancyId));
  ok(error, OperationType.UPDATE, `vacancies/${vacancyId}`);
}

/** O dono da vaga é definido pelo servidor (trigger), não pelo cliente. */
export async function createApplicationInDb(candidateUid: string, app: JobApplication): Promise<void> {
  const { error } = await supabase.from('applications').insert({
    id: sanitizeId(app.id),
    vacancy_id: sanitizeId(app.jobId),
    vacancy_owner_uid: candidateUid, // substituído pelo trigger com o dono real da vaga
    candidate_uid: candidateUid,
    candidate_name: clamp(app.candidateName, 100, 'Candidato'),
    phone: clamp(app.phone, 30, '+258 84 000 0000'),
    province: clamp(app.province, 60, 'Maputo Cidade'),
    experience: clamp(app.experience, 80, '1 ano'),
    note: clamp(app.note, 600),
    status: 'Pendente',
  });
  ok(error, OperationType.CREATE, `applications/${app.id}`);
}

export async function updateApplicationStatusInDb(
  _vacancyId: string,
  applicationId: string,
  status: ApplicationStatus,
  interviewDate?: string
): Promise<void> {
  const { error } = await supabase
    .from('applications')
    .update({ status, ...(interviewDate ? { interview_date: clamp(interviewDate, 60) } : {}) })
    .eq('id', sanitizeId(applicationId));
  ok(error, OperationType.UPDATE, `applications/${applicationId}`);
}

export async function createReviewInDb(authorUid: string, review: LeadReview): Promise<void> {
  const { error } = await supabase.from('reviews').insert({
    id: sanitizeId(review.id),
    author_uid: authorUid,
    lead_id: sanitizeId(review.leadId),
    client_name: clamp(review.clientName, 100, 'Cliente'),
    pro_name: clamp(review.proName, 100, 'Profissional'),
    rating: Math.max(1, Math.min(5, Number(review.rating) || 5)),
    comment: clamp(review.comment, 600),
  });
  ok(error, OperationType.CREATE, `reviews/${review.id}`);
}

function mapLead(d: Row): LeadItem {
  return {
    id: String(d.id),
    service: String(d.service_name || 'Serviço'),
    specialtyId: String(d.specialty_id || ''),
    description: String(d.description || ''),
    province: String(d.province || ''),
    city: String(d.city || ''),
    bairro: String(d.bairro || ''),
    spaceType: (d.space_type as LeadItem['spaceType']) || 'Casa',
    materialsProvider: (d.materials_provider as LeadItem['materialsProvider']) || 'Profissional fornece',
    urgency: String(d.urgency || 'Urgente'),
    ...(d.preferred_date ? { preferredDate: String(d.preferred_date) } : {}),
    ...(d.preferred_time_slot ? { preferredTimeSlot: String(d.preferred_time_slot) } : {}),
    clientName: 'Cliente TáFeito',
    phone: String(d.masked_phone || '+258 84 *** ****'),
    otpValidated: true,
    unlockCost: Number(d.unlock_cost ?? 40),
    unlockCostCoins: Number(d.unlock_cost_coins ?? 8),
    unlocked: false,
    unlocksCount: Number(d.unlocks_count ?? 0),
    maxUnlocks: Number(d.max_unlocks ?? 3),
    unlockedByNames: [],
    status: (d.status as LeadItem['status']) || 'open',
    reportedSpam: Boolean(d.reported_spam),
    timeAgo: 'Sincronizado',
  };
}

export function subscribeUserPrivateAndLedger(
  uid: string,
  callbacks: {
    onAccountUpdate: (patch: Partial<UserBootstrap>) => void;
    onTransactionsUpdate: (walletTxs: WalletTransaction[], coinTxs: CoinTransaction[]) => void;
    onLeadsUpdate: (leads: LeadItem[]) => void;
  }
): () => void {
  let active = true;

  const refreshAccount = async () => {
    try {
      const { pub, priv } = await loadAccount(uid);
      if (!active) return;
      if (priv) {
        callbacks.onAccountUpdate({
          walletBalanceMzn: Number(priv.wallet_balance_mzn ?? 0),
          coinsBalance: Number(priv.coins_balance ?? 60),
          idDocumentUrl: String(priv.id_document_url ?? ''),
          idDocumentType: asDocType(priv.id_document_type),
          idDocumentNumber: String(priv.id_document_number ?? ''),
          idDocumentExpiry: String(priv.id_document_expiry ?? ''),
          email: String(priv.email ?? ''),
          phone: String(priv.phone ?? ''),
        });
      }
      if (pub) {
        callbacks.onAccountUpdate({
          displayName: String(pub.display_name ?? ''),
          kycStatus: (pub.kyc_status as KycStatus) || 'Pendente',
          availability: String(pub.availability ?? 'NOW'),
          proBio: String(pub.pro_bio ?? ''),
          proCategories: asCategories(pub.pro_categories),
        });
      }
    } catch (error) {
      console.error(error);
    }
  };

  const refreshTransactions = async () => {
    const { data, error } = await supabase
      .from('transactions')
      .select('*')
      .eq('owner_uid', uid)
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) {
      console.error('Supabase Error (transactions):', error.message);
      return;
    }
    if (!active) return;
    const wTxs: WalletTransaction[] = [];
    const cTxs: CoinTransaction[] = [];
    for (const d of (data ?? []) as Row[]) {
      if (d.kind === 'wallet') {
        wTxs.push({
          id: String(d.id),
          type: (d.type as 'TOPUP' | 'JOB_ACCESS_FEE') || 'TOPUP',
          label: String(d.label || ''),
          detail: String(d.detail || ''),
          amountMzn: Number(d.amount_mzn ?? 0),
          dateLabel: 'Nuvem',
          ...(d.provider ? { provider: d.provider as MobileWalletProvider } : {}),
        });
      } else {
        cTxs.push({
          id: String(d.id),
          type: (d.type as CoinTransaction['type']) || 'TOPUP',
          label: String(d.label || ''),
          detail: String(d.detail || ''),
          coinsDelta: Number(d.coins_delta ?? 0),
          ...(typeof d.amount_mzn === 'number' ? { amountMzn: d.amount_mzn } : {}),
          ...(d.provider ? { provider: d.provider as MobileWalletProvider } : {}),
          dateLabel: 'Nuvem',
        });
      }
    }
    callbacks.onTransactionsUpdate(wTxs, cTxs);
  };

  const refreshLeads = async () => {
    const { data, error } = await supabase
      .from('leads')
      .select('*')
      .in('status', ['open', 'full', 'completed'])
      .order('created_at', { ascending: false })
      .limit(300);
    if (error) {
      console.error('Supabase Error (leads):', error.message);
      return;
    }
    if (!active) return;
    callbacks.onLeadsUpdate(((data ?? []) as Row[]).map(mapLead));
  };

  const refreshAll = () => {
    void refreshAccount();
    void refreshTransactions();
    void refreshLeads();
  };
  refreshAll();

  const channel = supabase
    .channel(`tafeito-${uid}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'user_private', filter: `user_id=eq.${uid}` }, () => void refreshAccount())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles', filter: `id=eq.${uid}` }, () => void refreshAccount())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions', filter: `owner_uid=eq.${uid}` }, () => void refreshTransactions())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'leads' }, () => void refreshLeads())
    .subscribe();

  // Rede de segurança caso o tempo real falhe (por exemplo, rede móvel instável)
  const timer = window.setInterval(refreshAll, 60000);

  return () => {
    active = false;
    window.clearInterval(timer);
    void supabase.removeChannel(channel);
  };
}

export interface AdminUserRecord {
  uid: string;
  displayName: string;
  email: string;
  kycStatus: KycStatus;
  province: string;
  idDocumentUrl: string;
  idDocumentType: IdDocumentType;
  idDocumentNumber: string;
  idDocumentExpiry: string;
  phone: string;
  proCategories: string[];
  role: string;
}

export async function fetchUsersForAdmin(): Promise<AdminUserRecord[]> {
  const [profiles, privates] = await Promise.all([
    supabase.from('profiles').select('id, display_name, kyc_status, province, role, pro_categories').limit(1000),
    supabase.from('user_private').select('user_id, email, phone, id_document_url, id_document_type, id_document_number, id_document_expiry').limit(1000),
  ]);
  ok(profiles.error, OperationType.LIST, 'profiles');
  ok(privates.error, OperationType.LIST, 'user_private');
  const privById = new Map(((privates.data ?? []) as Row[]).map((p) => [String(p.user_id), p]));
  return ((profiles.data ?? []) as Row[]).map((p) => {
    const priv = privById.get(String(p.id));
    return {
      uid: String(p.id),
      displayName: String(p.display_name || 'Utilizador'),
      email: String(priv?.email || ''),
      kycStatus: (p.kyc_status as KycStatus) || 'Pendente',
      province: String(p.province || 'Maputo Cidade'),
      idDocumentUrl: String(priv?.id_document_url || ''),
      idDocumentType: asDocType(priv?.id_document_type),
      idDocumentNumber: String(priv?.id_document_number || ''),
      idDocumentExpiry: String(priv?.id_document_expiry || ''),
      phone: String(priv?.phone || ''),
      proCategories: asCategories(p.pro_categories),
      role: String(p.role || ''),
    };
  });
}

/** Mensagem legível para erros do Supabase na consola de administração. */
function friendlyAdminError(message: string): string {
  if (message.includes('documento_expirado')) {
    return 'Não é possível aprovar: a data de validade do documento falta ou já expirou.';
  }
  if (message.includes('documento_em_falta')) {
    return 'Não é possível aprovar: o utilizador ainda não enviou o documento (foto e número).';
  }
  return message;
}

export async function adminSetUserKycStatusInDb(targetUid: string, nextStatus: KycStatus): Promise<void> {
  const { data, error } = await supabase
    .from('profiles')
    .update({ kyc_status: nextStatus })
    .eq('id', targetUid)
    .select('id, kyc_status');
  if (error) {
    const msg = typeof error.message === 'string' ? error.message : String(error);
    console.error('Supabase Error: ', JSON.stringify({ error: msg, operationType: OperationType.UPDATE }));
    throw new Error(friendlyAdminError(msg));
  }
  // O Supabase não dá erro quando as regras de segurança bloqueiam a alteração: devolve 0 linhas.
  if (!data || data.length === 0) {
    throw new Error(
      'Sem permissão para alterar este utilizador. Confirme que a sua conta está na tabela "admins" (ver MIGRACAO-SUPABASE.md, passo 5).'
    );
  }
}

export async function adminRefundLeadInDb(params: {
  adminUid: string;
  coinTx: CoinTransaction;
  nextCoinsBalance?: number;
}): Promise<void> {
  const { error } = await supabase.rpc('admin_refund_coins', {
    p_user: params.adminUid,
    p_coins: Math.max(1, Math.min(1000, Math.abs(params.coinTx.coinsDelta))),
    p_tx_id: sanitizeId(params.coinTx.id),
    p_label: clamp(params.coinTx.label, 100, 'Reembolso de Moedas'),
    p_detail: clamp(params.coinTx.detail, 240, 'Reembolso de pedido denunciado'),
  });
  ok(error, OperationType.WRITE, `transactions/${params.coinTx.id}`);
}
