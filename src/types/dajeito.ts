export type MobileWalletProvider = 'mpesa' | 'emola' | 'mkesh';

export type SpaceType = 'Casa' | 'Apartamento' | 'Escritório/Comércio';

export type LeadUrgency =
  | 'Urgente'
  | 'Próximos 7 dias'
  | 'Próximos 30 dias'
  | 'Apenas pesquisando';

export type MaterialsProvider = 'Cliente fornece' | 'Profissional fornece';

export type KycStatus = 'Pendente' | 'Verificado' | 'Rejeitado';
export type IdDocumentType = 'BI' | 'Passaporte' | 'DIRE';

export interface ServiceCategory {
  id: string;
  name: string;
  groupName: string;
  shortDesc: string;
  icon: string;
}

export interface SpecialtyItem {
  id: string;
  categoryName: string;
  name: string;
  unlockCostCoins: number;
}

export interface CoinPackage {
  id: string;
  label: string;
  coins: number;
  priceMzn: number;
  description: string;
  popular?: boolean;
}

export interface CoinTransaction {
  id: string;
  type: 'TOPUP' | 'UNLOCK' | 'REFUND' | 'BONUS';
  label: string;
  detail: string;
  coinsDelta: number;
  amountMzn?: number;
  provider?: MobileWalletProvider;
  dateLabel: string;
}

export interface CreditPackage {
  id: string;
  label: string;
  amountMzn: number;
  bonusMzn: number;
  description: string;
  popular?: boolean;
}

export interface WalletTransaction {
  id: string;
  type: 'TOPUP' | 'JOB_ACCESS_FEE';
  label: string;
  detail: string;
  amountMzn: number;
  dateLabel: string;
  msisdn?: string;
  provider?: MobileWalletProvider;
  bonusMzn?: number;
}

export interface BusinessConfig {
  supportPhone: string;
  supportEmail: string;
  mpesaNumber: string;
  mpesaEntityCode: string;
  mpesaHolderName: string;
  officeAddress: string;
  nuit: string;
}

export interface KycProfile {
  id: string;
  name: string;
  phone: string;
  specialtySummary: string;
  province: string;
  idDocumentUrl: string;
  idDocumentType?: IdDocumentType;
  idDocumentNumber?: string;
  idDocumentExpiry?: string;
  proCategories?: string[];
  status: KycStatus;
  ratingAvg: number;
  reviewsCount: number;
  isPrimaryAccount?: boolean;
}

export interface LeadReview {
  id: string;
  leadId: string;
  clientName: string;
  proId: string;
  proName: string;
  rating: number;
  comment: string;
  dateLabel: string;
}

export interface LeadItem {
  id: string;
  service: string;
  specialtyId?: string;
  description: string;
  province?: string;
  city: string;
  bairro: string;
  addressReference?: string;
  latitude?: number;
  longitude?: number;
  gpsAccuracyMeters?: number;
  spaceType?: SpaceType;
  materialsProvider?: MaterialsProvider;
  urgency: string;
  preferredDate?: string;
  preferredTimeSlot?: string;
  clientName: string;
  phone: string;
  otpValidated?: boolean;
  unlockCost: number;
  unlockCostCoins?: number;
  unlocked: boolean;
  unlocksCount?: number;
  maxUnlocks?: number;
  unlockedByNames?: string[];
  status?: 'open' | 'full' | 'completed';
  reportedSpam?: boolean;
  reportReason?: string;
  refunded?: boolean;
  timeAgo: string;
}

export type CompanyJobStatus = 'Aberta' | 'Encerrada';

export type ContractType =
  | 'Tempo Inteiro'
  | 'Meio Período'
  | 'Temporário / Obra'
  | 'Prestação de Serviços';

export type ApplicationStatus = 'Pendente' | 'Entrevista' | 'Contratado' | 'Recusado';

export interface CompanyJobVacancy {
  id: string;
  companyName: string;
  title: string;
  province: string;
  cityZone: string;
  duration: string;
  minExperience: string;
  contractType: ContractType;
  salaryMzn: string;
  description: string;
  status: CompanyJobStatus;
  createdAtLabel: string;
}

export interface JobApplication {
  id: string;
  jobId: string;
  jobTitle: string;
  companyName: string;
  candidateName: string;
  phone: string;
  province: string;
  experience: string;
  note: string;
  status: ApplicationStatus;
  interviewDate?: string;
  createdAtLabel: string;
}

export interface ProNotificationItem {
  id: string;
  leadId: string;
  title: string;
  detail: string;
  province: string;
  service: string;
  read: boolean;
  createdAtLabel: string;
}

export interface TafeitoPersistedState {
  profile: {
    firstName: string;
    lastName: string;
    phone: string;
    email: string;
    bairroId: string;
    isProfessionalEnabled: boolean;
    proBio: string;
    proSpecialties: string[];
    proMinPriceMzn: number;
    proSpecialRequestsEnabled: boolean;
    proSpecialGroupIds: string[];
    proAreaMode: string;
    proRadiusKm: number;
    proRegionIds: string[];
    proMatchingProvinces?: string[];
    proCategories?: string[];
    proNotificationsEnabled?: boolean;
    proSchedule: Record<string, string[]>;
  };
  availability: string;
  walletBalanceMzn: number;
  walletTransactions: WalletTransaction[];
  coinsBalance: number;
  coinTransactions: CoinTransaction[];
  kycStatus: KycStatus;
  idDocumentUrl: string;
  idDocumentType?: IdDocumentType;
  idDocumentNumber?: string;
  idDocumentExpiry?: string;
  kycProfiles: KycProfile[];
  specialties: SpecialtyItem[];
  leadReviews: LeadReview[];
  notifications?: ProNotificationItem[];
  professionals: Record<string, unknown>[];
  orders: Record<string, unknown>[];
  openOffers: Record<string, unknown>[];
  messages: Record<string, unknown>[];
  reviews: Record<string, unknown>[];
  tickets: Record<string, unknown>[];
  businessConfig: BusinessConfig;
  leads: LeadItem[];
  companyVacancies?: CompanyJobVacancy[];
  jobApplications?: JobApplication[];
}
