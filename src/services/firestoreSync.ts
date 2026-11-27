import type { User } from 'firebase/auth';
import {
  increment,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  ApplicationStatus,
  CoinTransaction,
  CompanyJobVacancy,
  JobApplication,
  KycStatus,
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

export interface FirestoreUserBootstrap {
  displayName: string;
  kycStatus: KycStatus;
  availability: string;
  proBio: string;
  walletBalanceMzn: number;
  coinsBalance: number;
  idDocumentUrl: string;
  email: string;
  phone: string;
}

export async function ensureUserFirestoreDocs(user: User): Promise<FirestoreUserBootstrap> {
  const uid = sanitizeId(user.uid);
  const publicRef = doc(db, 'users', uid);
  const privateRef = doc(db, 'users', uid, 'private', 'account');

  let publicSnap;
  try {
    publicSnap = await getDoc(publicRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }

  let privateSnap;
  try {
    privateSnap = await getDoc(privateRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}/private/account`);
  }

  const displayName = clamp(user.displayName || user.email?.split('@')[0], 100, 'Utilizador TáFeito');
  const email = clamp(user.email ?? '', 120);

  if (!publicSnap.exists()) {
    try {
      await setDoc(publicRef, {
        uid,
        displayName,
        role: 'profissional',
        kycStatus: 'Pendente',
        availability: 'NOW',
        proBio: 'Prestador de serviços registado na plataforma TáFeito.',
        province: 'Maputo Cidade',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${uid}`);
    }
  }

  if (!privateSnap.exists()) {
    try {
      await setDoc(privateRef, {
        uid,
        email,
        phone: '',
        walletBalanceMzn: 0,
        coinsBalance: 60,
        idDocumentUrl: '',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${uid}/private/account`);
    }
  }

  const pubData = publicSnap.exists() ? publicSnap.data() : {};
  const privData = privateSnap.exists() ? privateSnap.data() : {};

  return {
    displayName: String(pubData.displayName || displayName),
    kycStatus: (pubData.kycStatus as KycStatus) || 'Pendente',
    availability: String(pubData.availability || 'NOW'),
    proBio: String(pubData.proBio || 'Prestador de serviços registado na plataforma TáFeito.'),
    walletBalanceMzn: Number(privData.walletBalanceMzn ?? 0),
    coinsBalance: Number(privData.coinsBalance ?? 60),
    idDocumentUrl: String(privData.idDocumentUrl || ''),
    email: String(privData.email || email),
    phone: String(privData.phone || ''),
  };
}

export async function updateUserAvailabilityInFirestore(uid: string, availability: string): Promise<void> {
  const safeUid = sanitizeId(uid);
  try {
    await updateDoc(doc(db, 'users', safeUid), {
      availability: ['NOW', 'TODAY', 'PAUSE_TOMORROW', 'OFFLINE'].includes(availability)
        ? availability
        : 'NOW',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${safeUid}`);
  }
}

export async function updateUserProfileInFirestore(
  uid: string,
  displayName: string,
  proBio: string
): Promise<void> {
  const safeUid = sanitizeId(uid);
  try {
    await updateDoc(doc(db, 'users', safeUid), {
      displayName: clamp(displayName, 100, 'Profissional'),
      proBio: clamp(proBio, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${safeUid}`);
  }
}

export async function uploadBiInFirestore(uid: string, idDocumentUrl: string): Promise<void> {
  const safeUid = sanitizeId(uid);
  const clampedUrl = idDocumentUrl.slice(0, 400000);
  try {
    await updateDoc(doc(db, 'users', safeUid, 'private', 'account'), {
      idDocumentUrl: clampedUrl,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${safeUid}/private/account`);
  }
}

export async function topupInFirestore(params: {
  uid: string;
  nextWalletMzn: number;
  nextCoins: number;
  walletTx: WalletTransaction;
  coinTx: CoinTransaction;
}): Promise<void> {
  const safeUid = sanitizeId(params.uid);
  const wTxId = sanitizeId(params.walletTx.id);
  const cTxId = sanitizeId(params.coinTx.id);

  const batch = writeBatch(db);
  batch.update(doc(db, 'users', safeUid, 'private', 'account'), {
    walletBalanceMzn: Math.max(0, Math.min(10000000, params.nextWalletMzn)),
    coinsBalance: Math.max(0, Math.min(1000000, params.nextCoins)),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'transactions', wTxId), {
    txId: wTxId,
    ownerUid: safeUid,
    kind: 'wallet',
    type: params.walletTx.type,
    label: clamp(params.walletTx.label, 100, 'Carregamento'),
    detail: clamp(params.walletTx.detail, 240, 'Depósito carteira móvel'),
    amountMzn: params.walletTx.amountMzn,
    ...(params.walletTx.provider ? { provider: params.walletTx.provider } : {}),
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'transactions', cTxId), {
    txId: cTxId,
    ownerUid: safeUid,
    kind: 'coin',
    type: params.coinTx.type,
    label: clamp(params.coinTx.label, 100, 'Compra de Moedas'),
    detail: clamp(params.coinTx.detail, 240, 'Pacote de Moedas TáFeito'),
    coinsDelta: params.coinTx.coinsDelta,
    ...(typeof params.coinTx.amountMzn === 'number' ? { amountMzn: params.coinTx.amountMzn } : {}),
    ...(params.coinTx.provider ? { provider: params.coinTx.provider } : {}),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${safeUid}/private/account`);
  }
}

export async function createLeadInFirestore(uid: string, lead: LeadItem): Promise<void> {
  const safeUid = sanitizeId(uid);
  const leadId = sanitizeId(lead.id);

  const batch = writeBatch(db);
  batch.set(doc(db, 'leads', leadId), {
    leadId,
    authorUid: safeUid,
    serviceName: clamp(lead.service, 120, 'Serviço Geral'),
    specialtyId: clamp(lead.specialtyId, 32, 'sp-1-1'),
    description: clamp(lead.description, 1000, 'Pedido enviado via TáFeito.'),
    province: clamp(lead.province || lead.city, 60, 'Maputo Cidade'),
    city: clamp(lead.city, 80, 'Maputo Cidade'),
    bairro: clamp(lead.bairro, 80, 'Centro'),
    spaceType: lead.spaceType || 'Casa',
    materialsProvider: lead.materialsProvider || 'Profissional fornece',
    urgency: clamp(lead.urgency, 60, 'Urgente'),
    ...(lead.preferredDate ? { preferredDate: clamp(lead.preferredDate, 20) } : {}),
    ...(lead.preferredTimeSlot ? { preferredTimeSlot: clamp(lead.preferredTimeSlot, 40) } : {}),
    maskedPhone: maskPhoneForPublic(lead.phone),
    unlockCost: Math.max(0, Math.min(10000, lead.unlockCost)),
    unlockCostCoins: Math.max(1, Math.min(500, lead.unlockCostCoins ?? 8)),
    unlocksCount: 0,
    maxUnlocks: 3,
    status: 'open',
    reportedSpam: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'leads', leadId, 'private', 'contact'), {
    leadId,
    authorUid: safeUid,
    clientName: clamp(lead.clientName, 100, 'Cliente'),
    phone: clamp(lead.phone, 30, '+258 84 000 0000'),
    ...(lead.addressReference ? { addressReference: clamp(lead.addressReference, 160) } : {}),
    ...(typeof lead.latitude === 'number' ? { latitude: lead.latitude } : {}),
    ...(typeof lead.longitude === 'number' ? { longitude: lead.longitude } : {}),
    ...(typeof lead.gpsAccuracyMeters === 'number'
      ? { gpsAccuracyMeters: lead.gpsAccuracyMeters }
      : {}),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `leads/${leadId}`);
  }
}

export async function unlockLeadInFirestore(params: {
  uid: string;
  proName: string;
  lead: LeadItem;
  nextCoinsBalance: number;
  coinTx: CoinTransaction;
}): Promise<{ clientName: string; phone: string } | null> {
  const safeUid = sanitizeId(params.uid);
  const leadId = sanitizeId(params.lead.id);
  const txId = sanitizeId(params.coinTx.id);
  const costCoins = Math.max(1, Math.min(500, params.lead.unlockCostCoins ?? 8));
  const currentUnlocks = params.lead.unlocksCount ?? 0;
  const maxUnlocks = params.lead.maxUnlocks ?? 3;
  const nextUnlocks = Math.min(maxUnlocks, currentUnlocks + 1);
  const nextStatus = nextUnlocks >= maxUnlocks ? 'full' : 'open';

  const batch = writeBatch(db);
  batch.set(doc(db, 'leads', leadId, 'unlocks', safeUid), {
    leadId,
    proUid: safeUid,
    proName: clamp(params.proName, 100, 'Profissional TáFeito'),
    costCoins,
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'leads', leadId), {
    unlocksCount: nextUnlocks,
    status: nextStatus,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', safeUid, 'private', 'account'), {
    coinsBalance: increment(-costCoins),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'transactions', txId), {
    txId,
    ownerUid: safeUid,
    kind: 'coin',
    type: 'UNLOCK',
    label: clamp(params.coinTx.label, 100, 'Desbloqueio de Contacto'),
    detail: clamp(params.coinTx.detail, 240, params.lead.service),
    coinsDelta: -costCoins,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leads/${leadId}/unlocks/${safeUid}`);
  }

  try {
    const contactSnap = await getDoc(doc(db, 'leads', leadId, 'private', 'contact'));
    if (contactSnap.exists()) {
      const data = contactSnap.data();
      return {
        clientName: String(data.clientName || params.lead.clientName),
        phone: String(data.phone || params.lead.phone),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `leads/${leadId}/private/contact`);
  }

  return null;
}

export async function reportLeadSpamInFirestore(leadId: string): Promise<void> {
  const safeId = sanitizeId(leadId);
  try {
    await updateDoc(doc(db, 'leads', safeId), {
      reportedSpam: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leads/${safeId}`);
  }
}

export async function createVacancyInFirestore(
  uid: string,
  vacancy: CompanyJobVacancy
): Promise<void> {
  const safeUid = sanitizeId(uid);
  const vacancyId = sanitizeId(vacancy.id);
  try {
    await setDoc(doc(db, 'vacancies', vacancyId), {
      vacancyId,
      ownerUid: safeUid,
      companyName: clamp(vacancy.companyName, 120, 'Empresa'),
      title: clamp(vacancy.title, 120, 'Vaga'),
      province: clamp(vacancy.province, 60, 'Maputo Cidade'),
      cityZone: clamp(vacancy.cityZone, 80, 'Centro'),
      duration: clamp(vacancy.duration, 60, 'Tempo Inteiro'),
      minExperience: clamp(vacancy.minExperience, 60, '1 ano'),
      contractType: vacancy.contractType,
      salaryMzn: clamp(vacancy.salaryMzn, 60, 'A combinar'),
      description: clamp(vacancy.description, 1200, 'Oportunidade publicada na TáFeito.'),
      status: vacancy.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `vacancies/${vacancyId}`);
  }
}

export async function toggleVacancyStatusInFirestore(
  vacancyId: string,
  nextStatus: 'Aberta' | 'Encerrada'
): Promise<void> {
  const safeId = sanitizeId(vacancyId);
  try {
    await updateDoc(doc(db, 'vacancies', safeId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `vacancies/${safeId}`);
  }
}

export async function createApplicationInFirestore(
  candidateUid: string,
  vacancyOwnerUid: string,
  app: JobApplication
): Promise<void> {
  const safeCandidateUid = sanitizeId(candidateUid);
  const safeOwnerUid = sanitizeId(vacancyOwnerUid);
  const vacancyId = sanitizeId(app.jobId);
  const appId = sanitizeId(app.id);

  try {
    await setDoc(doc(db, 'vacancies', vacancyId, 'applications', appId), {
      applicationId: appId,
      vacancyId,
      vacancyOwnerUid: safeOwnerUid,
      candidateUid: safeCandidateUid,
      candidateName: clamp(app.candidateName, 100, 'Candidato'),
      phone: clamp(app.phone, 30, '+258 84 000 0000'),
      province: clamp(app.province, 60, 'Maputo Cidade'),
      experience: clamp(app.experience, 80, '1 ano'),
      note: clamp(app.note, 600),
      status: 'Pendente',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `vacancies/${vacancyId}/applications/${appId}`
    );
  }
}

export async function updateApplicationStatusInFirestore(
  vacancyId: string,
  applicationId: string,
  status: ApplicationStatus,
  interviewDate?: string
): Promise<void> {
  const vId = sanitizeId(vacancyId);
  const aId = sanitizeId(applicationId);
  try {
    await updateDoc(doc(db, 'vacancies', vId, 'applications', aId), {
      status,
      ...(interviewDate ? { interviewDate: clamp(interviewDate, 60) } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `vacancies/${vId}/applications/${aId}`);
  }
}

export async function createReviewInFirestore(
  authorUid: string,
  review: LeadReview
): Promise<void> {
  const safeUid = sanitizeId(authorUid);
  const reviewId = sanitizeId(review.id);
  const leadId = sanitizeId(review.leadId);
  try {
    await setDoc(doc(db, 'reviews', reviewId), {
      reviewId,
      authorUid: safeUid,
      leadId,
      clientName: clamp(review.clientName, 100, 'Cliente'),
      proName: clamp(review.proName, 100, 'Profissional'),
      rating: Math.max(1, Math.min(5, Number(review.rating) || 5)),
      comment: clamp(review.comment, 600),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reviews/${reviewId}`);
  }
}

export function subscribeUserPrivateAndLedger(
  uid: string,
  callbacks: {
    onAccountUpdate: (patch: Partial<FirestoreUserBootstrap>) => void;
    onTransactionsUpdate: (walletTxs: WalletTransaction[], coinTxs: CoinTransaction[]) => void;
    onLeadsUpdate: (leads: LeadItem[]) => void;
  }
): Unsubscribe {
  const safeUid = sanitizeId(uid);
  const unsubPrivate = onSnapshot(
    doc(db, 'users', safeUid, 'private', 'account'),
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      callbacks.onAccountUpdate({
        walletBalanceMzn: Number(d.walletBalanceMzn ?? 0),
        coinsBalance: Number(d.coinsBalance ?? 60),
        idDocumentUrl: String(d.idDocumentUrl ?? ''),
        email: String(d.email ?? ''),
        phone: String(d.phone ?? ''),
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, `users/${safeUid}/private/account`);
    }
  );

  const unsubPublic = onSnapshot(
    doc(db, 'users', safeUid),
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      callbacks.onAccountUpdate({
        displayName: String(d.displayName ?? ''),
        kycStatus: (d.kycStatus as KycStatus) || 'Pendente',
        availability: String(d.availability ?? 'NOW'),
        proBio: String(d.proBio ?? ''),
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, `users/${safeUid}`);
    }
  );

  const txQuery = query(
    collection(db, 'transactions'),
    where('ownerUid', '==', safeUid)
  );
  const unsubTxs = onSnapshot(
    txQuery,
    (snapshot) => {
      const wTxs: WalletTransaction[] = [];
      const cTxs: CoinTransaction[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        if (d.kind === 'wallet') {
          wTxs.push({
            id: String(d.txId || docSnap.id),
            type: (d.type as 'TOPUP' | 'JOB_ACCESS_FEE') || 'TOPUP',
            label: String(d.label || ''),
            detail: String(d.detail || ''),
            amountMzn: Number(d.amountMzn ?? 0),
            dateLabel: 'Nuvem',
            ...(d.provider ? { provider: d.provider as MobileWalletProvider } : {}),
          });
        } else {
          cTxs.push({
            id: String(d.txId || docSnap.id),
            type: (d.type as CoinTransaction['type']) || 'TOPUP',
            label: String(d.label || ''),
            detail: String(d.detail || ''),
            coinsDelta: Number(d.coinsDelta ?? 0),
            ...(typeof d.amountMzn === 'number' ? { amountMzn: d.amountMzn } : {}),
            ...(d.provider ? { provider: d.provider as MobileWalletProvider } : {}),
            dateLabel: 'Nuvem',
          });
        }
      });
      callbacks.onTransactionsUpdate(wTxs, cTxs);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'transactions');
    }
  );

  const leadsQuery = query(
    collection(db, 'leads'),
    where('status', 'in', ['open', 'full', 'completed'])
  );
  const unsubLeads = onSnapshot(
    leadsQuery,
    (snapshot) => {
      const items: LeadItem[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        items.push({
          id: String(d.leadId || docSnap.id),
          service: String(d.serviceName || 'Serviço'),
          specialtyId: String(d.specialtyId || ''),
          description: String(d.description || ''),
          province: String(d.province || ''),
          city: String(d.city || ''),
          bairro: String(d.bairro || ''),
          spaceType: (d.spaceType as LeadItem['spaceType']) || 'Casa',
          materialsProvider:
            (d.materialsProvider as LeadItem['materialsProvider']) || 'Profissional fornece',
          urgency: String(d.urgency || 'Urgente'),
          ...(d.preferredDate ? { preferredDate: String(d.preferredDate) } : {}),
          ...(d.preferredTimeSlot ? { preferredTimeSlot: String(d.preferredTimeSlot) } : {}),
          clientName: 'Cliente TáFeito',
          phone: String(d.maskedPhone || '+258 84 *** ****'),
          otpValidated: true,
          unlockCost: Number(d.unlockCost ?? 40),
          unlockCostCoins: Number(d.unlockCostCoins ?? 8),
          unlocked: false,
          unlocksCount: Number(d.unlocksCount ?? 0),
          maxUnlocks: Number(d.maxUnlocks ?? 3),
          unlockedByNames: [],
          status: (d.status as LeadItem['status']) || 'open',
          reportedSpam: Boolean(d.reportedSpam),
          timeAgo: 'Sincronizado',
        });
      });
      callbacks.onLeadsUpdate(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'leads');
    }
  );

  return () => {
    unsubPrivate();
    unsubPublic();
    unsubTxs();
    unsubLeads();
  };
}

export interface FirestoreAdminUserRecord {
  uid: string;
  displayName: string;
  email: string;
  kycStatus: KycStatus;
  province: string;
  idDocumentUrl: string;
}

export async function fetchFirestoreUsersForAdmin(): Promise<FirestoreAdminUserRecord[]> {
  try {
    const snap = await getDocs(collection(db, 'users'));
    const results: FirestoreAdminUserRecord[] = [];
    for (const userDoc of snap.docs) {
      const d = userDoc.data();
      let email = '';
      let idDocumentUrl = '';
      try {
        const privSnap = await getDoc(doc(db, 'users', userDoc.id, 'private', 'account'));
        if (privSnap.exists()) {
          const pd = privSnap.data();
          email = String(pd.email || '');
          idDocumentUrl = String(pd.idDocumentUrl || '');
        }
      } catch {
        // private doc might not exist yet
      }
      results.push({
        uid: userDoc.id,
        displayName: String(d.displayName || 'Utilizador'),
        email,
        kycStatus: (d.kycStatus as KycStatus) || 'Pendente',
        province: String(d.province || 'Maputo Cidade'),
        idDocumentUrl,
      });
    }
    return results;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function adminSetUserKycStatusInFirestore(
  targetUid: string,
  nextStatus: KycStatus
): Promise<void> {
  const safeUid = sanitizeId(targetUid);
  try {
    await updateDoc(doc(db, 'users', safeUid), {
      kycStatus: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${safeUid}`);
  }
}

export async function adminRefundLeadInFirestore(params: {
  adminUid: string;
  nextCoinsBalance: number;
  coinTx: CoinTransaction;
}): Promise<void> {
  const safeUid = sanitizeId(params.adminUid);
  const txId = sanitizeId(params.coinTx.id);
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', safeUid, 'private', 'account'), {
    coinsBalance: Math.max(0, Math.min(1000000, params.nextCoinsBalance)),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'transactions', txId), {
    txId,
    ownerUid: safeUid,
    kind: 'coin',
    type: 'REFUND',
    label: clamp(params.coinTx.label, 100, 'Reembolso de Moedas'),
    detail: clamp(params.coinTx.detail, 240, 'Reembolso de pedido denunciado'),
    coinsDelta: params.coinTx.coinsDelta,
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `transactions/${txId}`);
  }
}
