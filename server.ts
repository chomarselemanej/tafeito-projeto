import 'dotenv/config';
import { GoogleGenAI, Type } from '@google/genai';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  ALL_61_SPECIALTIES,
  COIN_PACKAGES,
  CREDIT_PACKAGES,
  INITIAL_PERSISTED_STATE,
  SERVICE_CATEGORIES,
  sanitizeProCategories,
} from './src/data/dajeitoData.ts';
import {
  blockExposedFilesMiddleware,
  clampString,
  createRateLimiter,
  extractVerifiedUser,
  getClientIp,
  getSecurityEvents,
  hasDangerousKeys,
  httpsAndHeadersMiddleware,
  isValidSafeImageDataUrl,
  logSecurityEvent,
  requireAdmin,
  strictCorsAndCsrfMiddleware,
} from './src/security/serverSecurity.ts';
import { creditTopupInDb } from './src/security/supabaseAdmin.ts';
import {
  getOtpConfigStatus,
  sendOtpChallenge,
  verifyOtpChallenge,
} from './src/services/otpProvider.ts';
import {
  chargeMobileWallet,
  getPaymentProvidersStatus,
} from './src/services/paymentProviders.ts';
import { findNearestMozLocation } from './src/utils/mozLocations.ts';
import type {
  CoinTransaction,
  LeadItem,
  MobileWalletProvider,
  ProNotificationItem,
  TafeitoPersistedState,
  WalletTransaction,
} from './src/types/dajeito.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '.data');
const STORE_FILE = path.join(DATA_DIR, 'tafeito-store.json');
const LEGACY_STORE_FILE = path.join(DATA_DIR, 'dajeito-store.json');

function maskPhoneForPublic(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  const local = digits.startsWith('258') ? digits.slice(3) : digits;
  const prefix = local.slice(0, 2) || '84';
  return `+258 ${prefix} *** ****`;
}

function normalizeLead(lead: LeadItem): LeadItem {
  const matchedSpec =
    ALL_61_SPECIALTIES.find((s) => s.id === lead.specialtyId) ||
    ALL_61_SPECIALTIES.find((s) =>
      String(lead.service || '').toLowerCase().includes(s.name.toLowerCase().slice(0, 8))
    );
  const unlocksCount =
    typeof lead.unlocksCount === 'number'
      ? Math.max(0, Math.min(3, Math.round(lead.unlocksCount)))
      : lead.unlocked
        ? 1
        : 0;
  const maxUnlocks = 3;
  const status =
    lead.status === 'completed' || lead.status === 'full' || lead.status === 'open'
      ? lead.status
      : unlocksCount >= maxUnlocks
        ? 'full'
        : 'open';

  const latNum = typeof lead.latitude === 'number' && Number.isFinite(lead.latitude)
    ? Math.max(-90, Math.min(90, Number(lead.latitude.toFixed(6))))
    : undefined;
  const lngNum = typeof lead.longitude === 'number' && Number.isFinite(lead.longitude)
    ? Math.max(-180, Math.min(180, Number(lead.longitude.toFixed(6))))
    : undefined;
  const accNum =
    typeof lead.gpsAccuracyMeters === 'number' && Number.isFinite(lead.gpsAccuracyMeters)
      ? Math.max(0, Math.min(50000, Math.round(lead.gpsAccuracyMeters)))
      : undefined;

  return {
    ...lead,
    id: clampString(lead.id, 128, `lead-${Date.now()}`),
    service: clampString(lead.service, 120, 'Serviço Geral'),
    description: clampString(lead.description, 1000, 'Pedido enviado via TáFeito.'),
    province: clampString(lead.province || lead.city, 60, 'Maputo Cidade'),
    city: clampString(lead.city, 80, 'Maputo Cidade'),
    bairro: clampString(lead.bairro, 80, 'Centro'),
    ...(lead.addressReference
      ? { addressReference: clampString(lead.addressReference, 160) }
      : {}),
    ...(latNum !== undefined && lngNum !== undefined
      ? { latitude: latNum, longitude: lngNum }
      : {}),
    ...(accNum !== undefined ? { gpsAccuracyMeters: accNum } : {}),
    clientName: clampString(lead.clientName, 100, 'Cliente'),
    phone: clampString(lead.phone, 30, '+258 84 000 0000'),
    urgency: clampString(lead.urgency, 60, 'Urgente'),
    ...(lead.preferredDate ? { preferredDate: clampString(lead.preferredDate, 20) } : {}),
    ...(lead.preferredTimeSlot
      ? { preferredTimeSlot: clampString(lead.preferredTimeSlot, 40) }
      : {}),
    spaceType:
      lead.spaceType === 'Apartamento' || lead.spaceType === 'Escritório/Comércio'
        ? lead.spaceType
        : 'Casa',
    materialsProvider:
      lead.materialsProvider === 'Cliente fornece'
        ? 'Cliente fornece'
        : 'Profissional fornece',
    otpValidated: Boolean(lead.otpValidated ?? true),
    unlockCostCoins: matchedSpec?.unlockCostCoins ?? Math.max(1, Math.min(50, Number(lead.unlockCostCoins) || 8)),
    unlockCost: Math.max(5, Math.min(500, Number(lead.unlockCost) || 40)),
    unlocksCount,
    maxUnlocks,
    unlockedByNames: Array.isArray(lead.unlockedByNames)
      ? lead.unlockedByNames.slice(0, 5).map((n) => clampString(n, 100))
      : [],
    status,
  };
}

function ensureStore(): TafeitoPersistedState {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const sourceFile = fs.existsSync(STORE_FILE)
      ? STORE_FILE
      : fs.existsSync(LEGACY_STORE_FILE)
        ? LEGACY_STORE_FILE
        : null;
    if (sourceFile) {
      const raw = fs.readFileSync(sourceFile, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<TafeitoPersistedState>;
      const rawLeads =
        Array.isArray(parsed.leads) && parsed.leads.length > 0
          ? parsed.leads
          : INITIAL_PERSISTED_STATE.leads;

      return {
        ...INITIAL_PERSISTED_STATE,
        ...parsed,
        leads: rawLeads.map(normalizeLead),
        coinsBalance:
          typeof parsed.coinsBalance === 'number'
            ? parsed.coinsBalance
            : INITIAL_PERSISTED_STATE.coinsBalance,
        coinTransactions:
          Array.isArray(parsed.coinTransactions) && parsed.coinTransactions.length > 0
            ? parsed.coinTransactions
            : INITIAL_PERSISTED_STATE.coinTransactions,
        kycStatus: parsed.kycStatus ?? INITIAL_PERSISTED_STATE.kycStatus,
        idDocumentUrl: parsed.idDocumentUrl ?? INITIAL_PERSISTED_STATE.idDocumentUrl,
        idDocumentType:
          parsed.idDocumentType === 'Passaporte' || parsed.idDocumentType === 'DIRE' ? parsed.idDocumentType : 'BI',
        idDocumentNumber: parsed.idDocumentNumber ?? INITIAL_PERSISTED_STATE.idDocumentNumber,
        idDocumentExpiry: parsed.idDocumentExpiry ?? INITIAL_PERSISTED_STATE.idDocumentExpiry,
        kycProfiles: (
          Array.isArray(parsed.kycProfiles) && parsed.kycProfiles.length > 0
            ? parsed.kycProfiles
            : INITIAL_PERSISTED_STATE.kycProfiles
        ).map((kp) => ({
          ...kp,
          phone: String(kp.phone || '').replace(/85225195/g, '852251295'),
        })),
        specialties:
          Array.isArray(parsed.specialties) && parsed.specialties.length >= 61
            ? parsed.specialties
            : INITIAL_PERSISTED_STATE.specialties,
        leadReviews: Array.isArray(parsed.leadReviews)
          ? parsed.leadReviews
          : INITIAL_PERSISTED_STATE.leadReviews,
        notifications: Array.isArray(parsed.notifications)
          ? parsed.notifications
          : INITIAL_PERSISTED_STATE.notifications,
        companyVacancies: Array.isArray(parsed.companyVacancies)
          ? parsed.companyVacancies
          : INITIAL_PERSISTED_STATE.companyVacancies,
        jobApplications: Array.isArray(parsed.jobApplications)
          ? parsed.jobApplications
          : INITIAL_PERSISTED_STATE.jobApplications,
        profile: {
          ...INITIAL_PERSISTED_STATE.profile,
          ...(parsed.profile ?? {}),
          proSchedule: {
            ...INITIAL_PERSISTED_STATE.profile.proSchedule,
            ...(parsed.profile?.proSchedule ?? {}),
          },
        },
        businessConfig: {
          ...INITIAL_PERSISTED_STATE.businessConfig,
          ...(parsed.businessConfig ?? {}),
          supportPhone: String(
            parsed.businessConfig?.supportPhone ?? INITIAL_PERSISTED_STATE.businessConfig.supportPhone
          ).replace(/85225195/g, '852251295'),
          mpesaNumber: String(
            parsed.businessConfig?.mpesaNumber ?? INITIAL_PERSISTED_STATE.businessConfig.mpesaNumber
          ).replace(/85225195/g, '852251295'),
        },
      };
    }
  } catch (err) {
    console.error('Failed reading store, resetting to default:', err);
  }
  return structuredClone(INITIAL_PERSISTED_STATE);
}

function writeStore(next: TafeitoPersistedState): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const resolvedTarget = path.resolve(STORE_FILE);
    if (!resolvedTarget.startsWith(DATA_DIR + path.sep)) {
      throw new Error('Unsafe store path');
    }
    fs.writeFileSync(resolvedTarget, JSON.stringify(next, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed writing store:', err);
  }
}

let store: TafeitoPersistedState = ensureStore();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(httpsAndHeadersMiddleware);
app.use(blockExposedFilesMiddleware);
app.use(express.json({ limit: '1mb' }));

// Global API security guards
const apiRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 120,
  label: 'api-global',
});
const sensitiveActionLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 15,
  label: 'api-sensitive',
});

app.use('/api', strictCorsAndCsrfMiddleware, apiRateLimiter, (req, res, next) => {
  if (req.body && hasDangerousKeys(req.body)) {
    logSecurityEvent({
      type: 'INVALID_PAYLOAD',
      ip: getClientIp(req),
      method: req.method,
      path: req.originalUrl,
      reason: 'Blocked prototype pollution or NoSQL operator key in JSON body.',
    });
    res.status(400).json({ error: 'Payload rejeitado pela política de segurança.' });
    return;
  }
  next();
});

const PORT = Number(process.env.PORT || 3000);

app.get('/api/health', (_req, res) => {
  const payStatus = getPaymentProvidersStatus();
  const otpStatus = getOtpConfigStatus();
  res.json({
    ok: true,
    service: 'tafeito-api',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    mpesaConfigured: payStatus.mpesaConfigured,
    mpesaEnvironment: payStatus.mpesaEnvironment,
    emolaConfigured: payStatus.emolaConfigured,
    otpConfigured: otpStatus.configured,
    otpProvider: otpStatus.provider,
  });
});

app.get('/api/state', async (req, res) => {
  const verifiedUser = await extractVerifiedUser(req);
  const isAdmin = Boolean(verifiedUser?.isAdmin);

  const sanitizedLeads = store.leads.map((lead) =>
    lead.unlocked || isAdmin
      ? lead
      : {
          ...lead,
          clientName: 'Cliente TáFeito',
          phone: maskPhoneForPublic(lead.phone),
          addressReference: lead.addressReference ? 'Ponto de referência oculto até desbloqueio' : undefined,
          latitude: undefined,
          longitude: undefined,
        }
  );

  res.json({
    ...store,
    leads: sanitizedLeads,
    kycProfiles: isAdmin
      ? store.kycProfiles
      : (store.kycProfiles ?? []).map((p) => ({
          ...p,
          phone: maskPhoneForPublic(p.phone),
          idDocumentUrl: p.isPrimaryAccount ? p.idDocumentUrl : '',
          idDocumentNumber: p.isPrimaryAccount ? p.idDocumentNumber : '',
        })),
  });
});

app.get('/api/location/reverse', async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    res.status(400).json({ error: 'Coordenadas GPS inválidas.' });
    return;
  }

  const nearest = findNearestMozLocation(lat, lng);
  let addressSuggestion = '';
  let streetBairro = '';

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat.toFixed(6))}&lon=${encodeURIComponent(lng.toFixed(6))}&accept-language=pt`;
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'TaFeitoMozambique/1.0' },
    });
    clearTimeout(timer);
    if (resp.ok) {
      const data = (await resp.json()) as {
        address?: {
          road?: string;
          house_number?: string;
          suburb?: string;
          neighbourhood?: string;
        };
      };
      const a = data.address;
      if (a) {
        streetBairro = clampString(a.neighbourhood || a.suburb || '', 80);
        const parts = [a.road, a.house_number, a.neighbourhood || a.suburb].filter(Boolean);
        addressSuggestion = clampString(parts.join(', '), 160);
      }
    }
  } catch {
    // Fallback gracefully to Mozambique built-in Haversine match
  }

  res.json({
    ok: true,
    province: nearest.province,
    city: nearest.city,
    bairro: streetBairro || nearest.bairro,
    matchedBairro: nearest.bairro,
    distanceKm: nearest.distanceKm,
    addressSuggestion,
  });
});

// Privileged fields cannot be modified via general /api/state updates by non-admins
const PRIVILEGED_STATE_KEYS = [
  'walletBalanceMzn',
  'coinsBalance',
  'walletTransactions',
  'coinTransactions',
  'kycStatus',
  'kycProfiles',
  'businessConfig',
] as const;

app.put('/api/state', async (req, res) => {
  const incoming = req.body as Partial<TafeitoPersistedState> | undefined;
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
    res.status(400).json({ error: 'Payload inválido.' });
    return;
  }

  const verifiedUser = await extractVerifiedUser(req);
  const isAdmin = Boolean(verifiedUser?.isAdmin);

  const touchesPrivileged = PRIVILEGED_STATE_KEYS.some((key) => key in incoming);
  if (touchesPrivileged && !isAdmin) {
    logSecurityEvent({
      type: 'ADMIN_FORBIDDEN',
      ip: getClientIp(req),
      method: req.method,
      path: req.originalUrl,
      reason: 'Blocked unprivileged attempt to modify financial, KYC, or businessConfig fields.',
    });
    res.status(403).json({
      error: 'Operação não permitida: saldos, KYC e configurações oficiais só podem ser alterados via rotas protegidas.',
    });
    return;
  }

  let nextIdDocumentType: 'BI' | 'Passaporte' | 'DIRE' | undefined;
  let nextIdDocumentNumber: string | undefined;
  let nextIdDocumentExpiry: string | undefined;
  if (incoming.idDocumentUrl !== undefined) {
    if (
      typeof incoming.idDocumentUrl !== 'string' ||
      !isValidSafeImageDataUrl(incoming.idDocumentUrl, 400000)
    ) {
      res.status(400).json({
        error: 'Documento de identidade (BI/Passaporte) inválido ou acima do tamanho máximo permitido (400 KB).',
      });
      return;
    }
    const rawType = incoming.idDocumentType ?? 'BI';
    if (rawType !== 'BI' && rawType !== 'Passaporte' && rawType !== 'DIRE') {
      res.status(400).json({ error: 'Tipo de documento inválido. Use BI, Passaporte ou DIRE.' });
      return;
    }
    const rawNumber = String(incoming.idDocumentNumber ?? '')
      .toUpperCase()
      .replace(/[\s-]+/g, '');
    const numberOk =
      rawType === 'Passaporte'
        ? /^[A-Z0-9]{6,12}$/.test(rawNumber)
        : rawType === 'DIRE'
          ? /^[A-Z0-9]{5,20}$/.test(rawNumber)
          : /^\d{12}[A-Z]$/.test(rawNumber);
    if (!numberOk) {
      res.status(400).json({
        error:
          rawType === 'Passaporte'
            ? 'Número de passaporte inválido (6 a 12 letras/números).'
            : rawType === 'DIRE'
              ? 'Número de DIRE inválido (5 a 20 letras/números).'
              : 'Número de BI inválido (12 dígitos seguidos de 1 letra).',
      });
      return;
    }
    const rawExpiry = String(incoming.idDocumentExpiry ?? '');
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rawExpiry) || Number.isNaN(Date.parse(rawExpiry))) {
      res.status(400).json({ error: 'A data de validade do documento é obrigatória.' });
      return;
    }
    if (rawExpiry <= todayIso) {
      res.status(400).json({ error: 'Documento expirado: insira um documento dentro da validade.' });
      return;
    }
    nextIdDocumentType = rawType;
    nextIdDocumentNumber = rawNumber;
    nextIdDocumentExpiry = rawExpiry;
  }

  const nextAvailability =
    typeof incoming.availability === 'string' &&
    ['NOW', 'TODAY', 'PAUSE_TOMORROW', 'OFFLINE'].includes(incoming.availability)
      ? incoming.availability
      : store.availability;

  // Preserve server-authoritative unlock state & costs on existing leads unless admin
  const existingLeadsById = new Map(store.leads.map((l) => [l.id, l]));
  const nextLeads = Array.isArray(incoming.leads)
    ? incoming.leads.slice(0, 100).map((rawLead) => {
        const normalized = normalizeLead(rawLead);
        const existing = existingLeadsById.get(normalized.id);
        if (!existing || isAdmin) {
          return existing
            ? normalized
            : {
                ...normalized,
                unlocked: false,
                unlocksCount: 0,
                status: 'open' as const,
                unlockedByNames: [],
              };
        }
        return {
          ...normalized,
          phone: existing.phone,
          clientName: existing.clientName,
          unlocked: existing.unlocked,
          unlocksCount: existing.unlocksCount,
          unlockCostCoins: existing.unlockCostCoins,
          unlockCost: existing.unlockCost,
          unlockedByNames: existing.unlockedByNames,
          status:
            normalized.status === 'completed' ? 'completed' : existing.status,
        };
      })
    : store.leads;

  // Auto-generate matching notifications for brand-new leads
  const newMatchingNotifications: ProNotificationItem[] = [];
  const activeProvinces = Array.isArray(incoming.profile?.proMatchingProvinces)
    ? incoming.profile!.proMatchingProvinces
    : (store.profile.proMatchingProvinces ?? []);

  for (const l of nextLeads) {
    if (!existingLeadsById.has(l.id)) {
      const provinceMatch =
        activeProvinces.length === 0 ||
        activeProvinces.some((p) => (l.province || '').toLowerCase() === p.toLowerCase());
      if (provinceMatch) {
        newMatchingNotifications.push({
          id: `notif-${l.id}`,
          leadId: l.id,
          title: `Novo pedido compatível: ${l.service}`,
          detail: `${l.province || l.city} · ${l.bairro} · ${l.urgency} (${l.unlockCostCoins ?? 8} Moedas)`,
          province: l.province || l.city,
          service: l.service,
          read: false,
          createdAtLabel: 'Agora mesmo',
        });
      }
    }
  }

  const incomingNotifications = Array.isArray(incoming.notifications)
    ? incoming.notifications.slice(0, 60)
    : (store.notifications ?? []);
  const mergedNotifications = [
    ...newMatchingNotifications,
    ...incomingNotifications.filter(
      (n) => !newMatchingNotifications.some((mn) => mn.id === n.id)
    ),
  ].slice(0, 60);

  store = {
    ...store,
    availability: nextAvailability,
    leads: nextLeads,
    notifications: mergedNotifications,
    companyVacancies: Array.isArray(incoming.companyVacancies)
      ? incoming.companyVacancies.slice(0, 100)
      : store.companyVacancies,
    jobApplications: Array.isArray(incoming.jobApplications)
      ? incoming.jobApplications.slice(0, 200)
      : store.jobApplications,
    leadReviews: Array.isArray(incoming.leadReviews)
      ? incoming.leadReviews.slice(0, 200)
      : store.leadReviews,
    ...(incoming.idDocumentUrl !== undefined
      ? {
          idDocumentUrl: incoming.idDocumentUrl,
          idDocumentType: nextIdDocumentType,
          idDocumentNumber: nextIdDocumentNumber,
          idDocumentExpiry: nextIdDocumentExpiry,
          kycStatus: 'Pendente' as const,
        }
      : {}),
    profile: incoming.profile
      ? {
          ...store.profile,
          firstName: clampString(incoming.profile.firstName, 60, store.profile.firstName),
          lastName: clampString(incoming.profile.lastName, 60, store.profile.lastName),
          proBio: clampString(incoming.profile.proBio, 500, store.profile.proBio),
          ...(Array.isArray(incoming.profile.proMatchingProvinces)
            ? {
                proMatchingProvinces: incoming.profile.proMatchingProvinces
                  .slice(0, 12)
                  .map((p) => clampString(p, 60))
                  .filter(Boolean),
              }
            : {}),
          ...(Array.isArray(incoming.profile.proCategories)
            ? { proCategories: sanitizeProCategories(incoming.profile.proCategories) }
            : {}),
          ...(Array.isArray(incoming.profile.proSpecialties)
            ? {
                proSpecialties: incoming.profile.proSpecialties
                  .slice(0, 65)
                  .map((s) => clampString(s, 80))
                  .filter(Boolean),
              }
            : {}),
          ...(typeof incoming.profile.proNotificationsEnabled === 'boolean'
            ? { proNotificationsEnabled: incoming.profile.proNotificationsEnabled }
            : {}),
        }
      : store.profile,
    ...(isAdmin && incoming.businessConfig
      ? {
          businessConfig: {
            ...store.businessConfig,
            supportPhone: clampString(incoming.businessConfig.supportPhone, 60, store.businessConfig.supportPhone),
            supportEmail: clampString(incoming.businessConfig.supportEmail, 120, store.businessConfig.supportEmail),
            mpesaNumber: clampString(incoming.businessConfig.mpesaNumber, 60, store.businessConfig.mpesaNumber),
            mpesaEntityCode: clampString(incoming.businessConfig.mpesaEntityCode, 30, store.businessConfig.mpesaEntityCode),
            mpesaHolderName: clampString(incoming.businessConfig.mpesaHolderName, 120, store.businessConfig.mpesaHolderName),
            officeAddress: clampString(incoming.businessConfig.officeAddress, 140, store.businessConfig.officeAddress),
            nuit: clampString(incoming.businessConfig.nuit, 30, store.businessConfig.nuit),
          },
        }
      : {}),
  };

  writeStore(store);
  res.json({ ok: true, notifications: store.notifications });
});

app.post('/api/otp/send', sensitiveActionLimiter, async (req, res) => {
  const rawPhone = clampString(req.body?.phone, 24);
  const rawChannel = clampString(req.body?.channel, 16, 'sms').toLowerCase();
  const channel = rawChannel === 'whatsapp' ? 'whatsapp' : 'sms';

  const result = await sendOtpChallenge({ rawPhone, channel });
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json(result);
});

app.post('/api/otp/verify', sensitiveActionLimiter, (req, res) => {
  const rawPhone = clampString(req.body?.phone, 24);
  const code = clampString(req.body?.code, 8);
  const result = verifyOtpChallenge({ rawPhone, code });
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ ok: true, otpToken: result.otpToken });
});

app.post('/api/leads/:leadId/unlock', sensitiveActionLimiter, (req, res) => {
  const leadId = clampString(req.params.leadId, 128);
  const actorName = clampString(req.body?.actorName, 100, store.businessConfig.mpesaHolderName);

  if (store.kycStatus !== 'Verificado') {
    res.status(403).json({
      error: 'Recebimento de ofertas bloqueado: o documento (BI, Passaporte ou DIRE) aguarda aprovação do administrador TáFeito.',
    });
    return;
  }
  if (store.idDocumentExpiry) {
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    if (store.idDocumentExpiry <= todayIso) {
      res.status(403).json({
        error: 'O documento de identidade expirou. Envie um documento válido para voltar a receber ofertas.',
      });
      return;
    }
  }

  const lead = store.leads.find((l) => l.id === leadId);
  if (!lead) {
    res.status(404).json({ error: 'Pedido não encontrado.' });
    return;
  }
  if (lead.unlocked) {
    res.json({
      ok: true,
      lead,
      coinsBalance: store.coinsBalance,
      coinTransaction: null,
      walletTransaction: null,
    });
    return;
  }

  const unlocksCount = lead.unlocksCount ?? 0;
  const maxUnlocks = lead.maxUnlocks ?? 3;
  if (lead.status === 'full' || unlocksCount >= maxUnlocks) {
    res.status(409).json({
      error: 'Esgotado: este pedido já atingiu o limite máximo de 3 profissionais.',
    });
    return;
  }

  const costCoins = lead.unlockCostCoins ?? 8;
  if ((store.coinsBalance ?? 0) < costCoins) {
    res.status(402).json({
      error: `Saldo insuficiente (${store.coinsBalance ?? 0} Moedas). Precisa de ${costCoins} Moedas.`,
    });
    return;
  }

  const nextUnlocksCount = unlocksCount + 1;
  const nextStatus = nextUnlocksCount >= maxUnlocks ? ('full' as const) : (lead.status ?? ('open' as const));

  const coinTx: CoinTransaction = {
    id: `ctx-unlock-${Date.now()}`,
    type: 'UNLOCK',
    label: 'Desbloqueio de Contacto',
    detail: `${lead.service} · ${lead.city} (${lead.bairro})`,
    coinsDelta: -costCoins,
    dateLabel: 'Agora mesmo',
  };

  const walletTx: WalletTransaction = {
    id: `tx-unlock-${Date.now()}`,
    type: 'JOB_ACCESS_FEE',
    label: `Desbloqueio (${costCoins} Moedas)`,
    detail: `${lead.service} · ${lead.city} (${lead.bairro})`,
    amountMzn: -lead.unlockCost,
    dateLabel: 'Agora mesmo',
  };

  const updatedLead: LeadItem = {
    ...lead,
    unlocked: true,
    unlocksCount: nextUnlocksCount,
    status: nextStatus,
    unlockedByNames: [...(lead.unlockedByNames ?? []), actorName],
  };

  store = {
    ...store,
    coinsBalance: (store.coinsBalance ?? 0) - costCoins,
    coinTransactions: [coinTx, ...(store.coinTransactions ?? [])],
    walletTransactions: [walletTx, ...store.walletTransactions],
    leads: store.leads.map((l) => (l.id === leadId ? updatedLead : l)),
  };
  writeStore(store);

  res.json({
    ok: true,
    lead: updatedLead,
    coinsBalance: store.coinsBalance,
    coinTransaction: coinTx,
    walletTransaction: walletTx,
    message: `Contacto de ${updatedLead.clientName} desbloqueado por ${costCoins} Moedas! Já pode chamar no WhatsApp.`,
  });
});

// Strict Admin-only operational endpoints
app.put('/api/admin/business-config', requireAdmin, (req, res) => {
  const cfg = req.body as Partial<TafeitoPersistedState['businessConfig']> | undefined;
  if (!cfg || typeof cfg !== 'object') {
    res.status(400).json({ error: 'Configuração inválida.' });
    return;
  }
  store = {
    ...store,
    businessConfig: {
      ...store.businessConfig,
      supportPhone: clampString(cfg.supportPhone, 60, store.businessConfig.supportPhone),
      supportEmail: clampString(cfg.supportEmail, 120, store.businessConfig.supportEmail),
      mpesaNumber: clampString(cfg.mpesaNumber, 60, store.businessConfig.mpesaNumber),
      mpesaEntityCode: clampString(cfg.mpesaEntityCode, 30, store.businessConfig.mpesaEntityCode),
      mpesaHolderName: clampString(cfg.mpesaHolderName, 120, store.businessConfig.mpesaHolderName),
      officeAddress: clampString(cfg.officeAddress, 140, store.businessConfig.officeAddress),
      nuit: clampString(cfg.nuit, 30, store.businessConfig.nuit),
    },
  };
  writeStore(store);
  res.json({ ok: true, businessConfig: store.businessConfig });
});

app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  res.json({
    ok: true,
    kycStatus: store.kycStatus,
    idDocumentUrl: store.idDocumentUrl,
    idDocumentType: store.idDocumentType,
    idDocumentNumber: store.idDocumentNumber,
    idDocumentExpiry: store.idDocumentExpiry,
    kycProfiles: store.kycProfiles ?? [],
    specialties: store.specialties ?? ALL_61_SPECIALTIES,
    leads: store.leads,
    securityEvents: getSecurityEvents(),
  });
});

app.post('/api/admin/kyc/:profileId/decision', requireAdmin, (req, res) => {
  const profileId = clampString(req.params.profileId, 128);
  const rawStatus = clampString(req.body?.status, 32);
  if (rawStatus !== 'Verificado' && rawStatus !== 'Rejeitado' && rawStatus !== 'Pendente') {
    res.status(400).json({ error: 'Estado KYC inválido.' });
    return;
  }
  const nextStatus: 'Verificado' | 'Rejeitado' | 'Pendente' = rawStatus;
  const todayLocal = new Date();
  const todayIsoStr = `${todayLocal.getFullYear()}-${String(todayLocal.getMonth() + 1).padStart(2, '0')}-${String(todayLocal.getDate()).padStart(2, '0')}`;

  const profiles = store.kycProfiles ?? [];
  const target = profiles.find((p) => p.id === profileId);
  if (!target) {
    res.status(404).json({ error: 'Perfil KYC não encontrado.' });
    return;
  }

  if (nextStatus === 'Verificado') {
    const expiry = target.isPrimaryAccount ? (store.idDocumentExpiry ?? target.idDocumentExpiry) : target.idDocumentExpiry;
    if (!expiry || expiry <= todayIsoStr) {
      res.status(400).json({
        error: 'Não é possível aprovar: a data de validade do documento falta ou já expirou.',
      });
      return;
    }
  }

  const nextProfiles = profiles.map((p) =>
    p.id === profileId ? { ...p, status: nextStatus } : p
  );
  const nextPrimaryStatus = target.isPrimaryAccount ? nextStatus : store.kycStatus;

  store = {
    ...store,
    kycStatus: nextPrimaryStatus,
    kycProfiles: nextProfiles,
  };
  writeStore(store);

  res.json({
    ok: true,
    kycStatus: store.kycStatus,
    kycProfiles: store.kycProfiles,
    message: `Documento de identidade de ${target.name} atualizado para "${nextStatus}".`,
  });
});

app.put('/api/admin/specialties/:specialtyId', requireAdmin, (req, res) => {
  const specialtyId = clampString(req.params.specialtyId, 64);
  const nextCoins = Math.round(Number(req.body?.unlockCostCoins));
  if (!Number.isFinite(nextCoins) || nextCoins < 1 || nextCoins > 500) {
    res.status(400).json({ error: 'O custo em moedas deve estar entre 1 e 500.' });
    return;
  }

  const specialties = store.specialties ?? ALL_61_SPECIALTIES;
  const target = specialties.find((s) => s.id === specialtyId);
  if (!target) {
    res.status(404).json({ error: 'Especialidade não encontrada.' });
    return;
  }

  const nextSpecialties = specialties.map((s) =>
    s.id === specialtyId ? { ...s, unlockCostCoins: nextCoins } : s
  );
  const nextLeads = store.leads.map((l) =>
    l.specialtyId === specialtyId && !l.unlocked ? { ...l, unlockCostCoins: nextCoins } : l
  );

  store = {
    ...store,
    specialties: nextSpecialties,
    leads: nextLeads,
  };
  writeStore(store);

  res.json({
    ok: true,
    specialties: store.specialties,
    leads: store.leads,
    message: `Custo de "${target.name}" atualizado para ${nextCoins} Moedas.`,
  });
});

app.post('/api/admin/leads/:leadId/refund', requireAdmin, (req, res) => {
  const leadId = clampString(req.params.leadId, 128);
  const lead = store.leads.find((l) => l.id === leadId);
  if (!lead) {
    res.status(404).json({ error: 'Pedido não encontrado.' });
    return;
  }
  if (lead.refunded) {
    res.status(409).json({ error: 'Este pedido já foi reembolsado anteriormente.' });
    return;
  }

  const refundCoins = Math.max(1, Math.min(500, lead.unlockCostCoins ?? 8));
  const refundTx: CoinTransaction = {
    id: `ctx-refund-${Date.now()}`,
    type: 'REFUND',
    label: 'Reembolso de Moedas (Admin)',
    detail: `Pedido falso/denunciado · ${lead.service} (${lead.city})`,
    coinsDelta: refundCoins,
    dateLabel: 'Agora mesmo',
  };

  const updatedLead: LeadItem = {
    ...lead,
    refunded: true,
    reportedSpam: true,
  };

  store = {
    ...store,
    coinsBalance: Math.min(1000000, (store.coinsBalance ?? 0) + refundCoins),
    coinTransactions: [refundTx, ...(store.coinTransactions ?? [])],
    leads: store.leads.map((l) => (l.id === leadId ? updatedLead : l)),
  };
  writeStore(store);

  res.json({
    ok: true,
    lead: updatedLead,
    coinsBalance: store.coinsBalance,
    coinTransaction: refundTx,
    message: `+${refundCoins} Moedas reembolsadas para o pedido "${lead.service}".`,
  });
});

app.get('/api/admin/security-events', requireAdmin, (_req, res) => {
  res.json({ ok: true, events: getSecurityEvents() });
});

app.post('/api/ai/suggest-service', sensitiveActionLimiter, async (req, res) => {
  const description = clampString(req.body?.description, 600);
  if (description.length < 4) {
    res.status(400).json({ error: 'Descreva o serviço com pelo menos 4 caracteres.' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(503).json({
      error: 'A chave GEMINI_API_KEY não está configurada no painel Settings > Secrets.',
    });
    return;
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const catalogSummary = SERVICE_CATEGORIES.map(
      (c) => `${c.id} | ${c.name} (${c.groupName}): ${c.shortDesc}`
    ).join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `És um assistente de triagem da plataforma moçambicana TáFeito.\n\nPedido do cliente:\n"${description}"\n\nCatálogo:\n${catalogSummary}\n\nEscolhe o categoryId exato da lista acima, sugere a complexidade (simples, normal ou complexo), duração em horas (1 a 6) e uma explicação curta em português de Moçambique.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            categoryId: { type: Type.STRING },
            complexity: { type: Type.STRING, enum: ['simples', 'normal', 'complexo'] },
            estimatedHours: { type: Type.INTEGER },
            reason: { type: Type.STRING },
          },
          required: ['categoryId', 'complexity', 'estimatedHours', 'reason'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      categoryId?: string;
      complexity?: 'simples' | 'normal' | 'complexo';
      estimatedHours?: number;
      reason?: string;
    };

    const validCat = SERVICE_CATEGORIES.find((c) => c.id === parsed.categoryId);
    if (!validCat) {
      res.status(422).json({ error: 'Não foi possível identificar uma categoria exata para esta descrição.' });
      return;
    }

    res.json({
      categoryId: validCat.id,
      categoryName: validCat.name,
      complexity: parsed.complexity ?? 'normal',
      estimatedHours: Math.max(1, Math.min(6, Math.round(Number(parsed.estimatedHours) || 2))),
      reason: String(parsed.reason || `Recomendado: ${validCat.name}.`),
      source: 'gemini',
    });
  } catch (err) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('Gemini API error:', err);
    }
    res.status(502).json({
      error: 'Erro ao consultar o serviço Gemini IA. Tente novamente.',
    });
  }
});

const PROVIDER_NAMES: Record<MobileWalletProvider, string> = {
  mpesa: 'M-Pesa',
  emola: 'e-Mola',
  mkesh: 'mKesh',
};

const processedPaymentRefs = new Set<string>();

async function handleWalletTopup(req: express.Request, res: express.Response): Promise<void> {
  const msisdn = clampString(req.body?.msisdn, 20).replace(/\D/g, '');
  const coinPkgId = clampString(req.body?.coinPackageId, 32);
  const matchedCoinPkg = COIN_PACKAGES.find((p) => p.id === coinPkgId);

  const amountMzn = matchedCoinPkg
    ? matchedCoinPkg.priceMzn
    : Math.round(Number(req.body?.amountMzn) || 0);
  const rawProvider = clampString(req.body?.provider, 16, 'mpesa').toLowerCase();
  const provider: MobileWalletProvider =
    rawProvider === 'emola' || rawProvider === 'mkesh' ? rawProvider : 'mpesa';
  const providerLabel = PROVIDER_NAMES[provider];

  if (!/^[0-9]{9,12}$/.test(msisdn) || amountMzn < 50 || amountMzn > 5000) {
    res.status(400).json({
      error: `Número ${providerLabel} inválido (9 dígitos) ou montante fora do intervalo (50 MT – 5.000 MT).`,
    });
    return;
  }

  const matchedPkg = CREDIT_PACKAGES.find((p) => p.amountMzn === amountMzn);
  const bonusMzn = matchedPkg?.bonusMzn ?? 0;
  const creditedMzn = amountMzn + bonusMzn;

  const coinsCredited = matchedCoinPkg
    ? matchedCoinPkg.coins
    : amountMzn >= 1000
      ? 300
      : amountMzn >= 500
        ? 120
        : amountMzn >= 250
          ? 50
          : Math.max(10, Math.round(amountMzn / 5));

  const txId = `tx-top-${Date.now()}`;
  const refPrefix = provider === 'emola' ? 'EML' : provider === 'mkesh' ? 'MKH' : 'MPZ';
  const reference = `${refPrefix}-${Date.now().toString().slice(-6)}`;

  const charge = await chargeMobileWallet({
    provider,
    msisdn,
    amountMzn,
    reference,
  });

  if (!charge.ok) {
    res.status(402).json({
      error: charge.error || `Pagamento via ${providerLabel} não confirmado.`,
    });
    return;
  }

  processedPaymentRefs.add(reference);
  const payer = await extractVerifiedUser(req);
  const bonusSuffix = bonusMzn > 0 ? ` (+${bonusMzn} MT bónus)` : '';
  const providerRefInfo = charge.providerTransactionId
    ? ` · Gateway ${charge.providerTransactionId}`
    : '';
  const newTx = {
    id: txId,
    type: 'TOPUP' as const,
    label: `Carregamento ${providerLabel}`,
    detail: `Recarga ${providerLabel} (${msisdn}) · +${coinsCredited} Moedas · Ref ${reference}${providerRefInfo}${bonusSuffix}`,
    amountMzn: creditedMzn,
    dateLabel: 'Agora mesmo',
    msisdn,
    provider,
    bonusMzn,
  };

  const newCoinTx = {
    id: `ctx-${Date.now()}`,
    type: 'TOPUP' as const,
    label: `Compra de ${coinsCredited} Moedas (${providerLabel})`,
    detail: `${amountMzn} MT via ${providerLabel} (${msisdn}) · Ref ${reference}`,
    coinsDelta: coinsCredited,
    amountMzn,
    provider,
    dateLabel: 'Agora mesmo',
  };

  let creditWarning: string | undefined;
  if (payer) {
    const credited = await creditTopupInDb({
      userId: payer.uid,
      walletMzn: creditedMzn,
      coins: coinsCredited,
      walletTxId: newTx.id,
      coinTxId: newCoinTx.id,
      walletLabel: newTx.label,
      walletDetail: newTx.detail,
      coinLabel: newCoinTx.label,
      coinDetail: newCoinTx.detail,
      provider,
      amountMzn,
    });
    if (!credited.ok) {
      creditWarning = 'Pagamento confirmado, mas o crédito na conta ficou pendente. Contacte o suporte com a referência ' + reference + '.';
      console.error('[TOPUP] Falha a creditar na base de dados:', reference, credited.error);
    }
  }

  store = {
    ...store,
    walletBalanceMzn: Math.min(100000, store.walletBalanceMzn + creditedMzn),
    walletTransactions: [newTx, ...store.walletTransactions],
    coinsBalance: Math.min(1000000, (store.coinsBalance ?? 0) + coinsCredited),
    coinTransactions: [newCoinTx, ...(store.coinTransactions ?? [])],
  };
  writeStore(store);

  res.json({
    ok: true,
    mode: charge.mode,
    provider,
    reference,
    creditedMzn,
    coinsCredited,
    coinsBalance: store.coinsBalance,
    coinTransaction: newCoinTx,
    bonusMzn,
    walletBalanceMzn: store.walletBalanceMzn,
    transaction: newTx,
    message:
      creditWarning ??
      `Pagamento de ${amountMzn} MT via ${providerLabel} confirmado! +${coinsCredited} Moedas adicionadas à carteira.`,
  });
}

app.post('/api/wallet/topup', sensitiveActionLimiter, handleWalletTopup);
app.post('/api/mpesa/topup', sensitiveActionLimiter, handleWalletTopup);
app.post('/api/coins/topup', sensitiveActionLimiter, handleWalletTopup);

app.post('/api/payments/webhook/:provider', sensitiveActionLimiter, (req, res) => {
  const configuredSecret = process.env.PAYMENT_WEBHOOK_SECRET;
  const incomingSecret = String(req.headers['x-webhook-secret'] || '');
  if (configuredSecret) {
    const expectedBuf = Buffer.from(configuredSecret, 'utf8');
    const actualBuf = Buffer.from(incomingSecret, 'utf8');
    const secretValid =
      expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);
    if (!secretValid) {
      logSecurityEvent({
        type: 'AUTH_DENIED',
        ip: getClientIp(req),
        method: req.method,
        path: req.originalUrl,
        reason: 'Invalid webhook secret on payment callback.',
      });
      res.status(401).json({ error: 'Webhook não autorizado.' });
      return;
    }
  } else if (process.env.NODE_ENV === 'production') {
    res.status(503).json({ error: 'PAYMENT_WEBHOOK_SECRET não configurado.' });
    return;
  } else {
    res.status(503).json({ error: 'PAYMENT_WEBHOOK_SECRET não configurado para validação de webhook.' });
    return;
  }

  const ref = clampString(req.body?.reference || req.body?.output_TransactionID, 64);
  if (!ref) {
    res.status(400).json({ error: 'Referência de pagamento em falta.' });
    return;
  }
  if (processedPaymentRefs.has(ref)) {
    res.json({ ok: true, idempotent: true });
    return;
  }
  processedPaymentRefs.add(ref);
  res.json({ ok: true, recordedReference: ref });
});

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  // Global safe error handler (no stack traces leaked in production)
  app.use(
    (
      err: Error,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      if (process.env.NODE_ENV !== 'production') {
        console.error('Unhandled server error:', err);
      }
      res.status(500).json({ error: 'Erro interno do servidor.' });
    }
  );

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TáFeito full-stack server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
