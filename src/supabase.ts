import { createClient, type User } from '@supabase/supabase-js';

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

export const supabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

if (!supabaseConfigured) {
  console.error(
    'Supabase não configurado: defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY (ver .env.example).'
  );
}

export const supabase = createClient(
  SUPABASE_URL || 'http://localhost:54321',
  SUPABASE_ANON_KEY || 'chave-em-falta',
  { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
);

/** Utilizador autenticado, no formato simples usado pela app. */
export interface AppUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  /** Telemóvel em formato internacional (+258...), quando a conta foi criada com telemóvel. */
  phone: string;
}

export function toAppUser(user: User | null | undefined): AppUser | null {
  if (!user) return null;
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  return {
    uid: user.id,
    email: user.email ?? String(meta.contact_email || ''),
    emailVerified: Boolean(user.email) && (Boolean(user.email_confirmed_at) || meta.email_verified === true),
    displayName: String(
      meta.full_name || meta.name || user.email?.split('@')[0] || (user.phone ? `+${user.phone}` : '')
    ),
    phone: user.phone ? `+${user.phone}` : '',
  };
}

/** Avisa quando o login muda. Devolve a função para deixar de ouvir. */
export function onAuthChange(callback: (user: AppUser | null) => void): () => void {
  let active = true;
  void supabase.auth.getSession().then(({ data }) => {
    if (active) callback(toAppUser(data.session?.user));
  });
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    if (active) callback(toAppUser(session?.user));
  });
  return () => {
    active = false;
    data.subscription.unsubscribe();
  };
}

export async function signInWithGoogle() {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  });
  if (error) throw error;
}

// ---------- Conta com telemóvel (+258) e palavra-passe ----------

/** Aceita 84 123 4567, 841234567 ou +258841234567. Devolve +2588XXXXXXXX ou null. */
export function toMozE164(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  const local = digits.startsWith('258') && digits.length === 12 ? digits.slice(3) : digits;
  return /^8[2-7]\d{7}$/.test(local) ? `+258${local}` : null;
}

export type PortalKind = 'cliente' | 'profissional' | 'empresa';

export interface SignUpInput {
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
  password: string;
  portal: PortalKind;
  categories?: string[];
  companySector?: string;
  companyNuit?: string;
}

function friendlyAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('already registered') || m.includes('already been registered') || m.includes('user_already_exists')) {
    return 'Este telemóvel já tem conta. Use "Entrar".';
  }
  if (m.includes('invalid login credentials')) {
    return 'Telemóvel/email ou palavra-passe incorretos.';
  }
  if (m.includes('signups not allowed for this provider') || m.includes('phone_provider_disabled') || m.includes('phone signups are disabled')) {
    return 'O registo por telemóvel está desligado no Supabase. Ative Authentication → Providers → Phone (ver MIGRACAO-SUPABASE.md).';
  }
  if (m.includes('password')) {
    return 'Palavra-passe inválida. Use pelo menos 8 caracteres, sem espaços.';
  }
  if (m.includes('rate limit') || m.includes('too many')) {
    return 'Demasiadas tentativas. Aguarde um minuto e tente de novo.';
  }
  return message;
}

/** Cria a conta (Cliente, Profissional ou Empresa) com telemóvel + palavra-passe. */
export async function signUpWithPhone(input: SignUpInput): Promise<AppUser> {
  const phone = toMozE164(input.phone);
  if (!phone) throw new Error('Telemóvel inválido. Use 9 dígitos moçambicanos (ex.: 84 123 4567).');
  const fullName = `${input.firstName.trim()} ${input.lastName.trim()}`.trim().slice(0, 100);
  const { data, error } = await supabase.auth.signUp({
    phone,
    password: input.password,
    options: {
      data: {
        full_name: fullName,
        portal: input.portal,
        contact_email: (input.email || '').trim().slice(0, 120),
        categories: (input.categories ?? []).slice(0, 5),
        company_sector: (input.companySector || '').trim().slice(0, 120),
        company_nuit: (input.companyNuit || '').trim().slice(0, 30),
      },
    },
  });
  if (error) throw new Error(friendlyAuthError(error.message));
  if (!data.session) {
    // Com "Confirm phone" ligado, o Supabase pede um SMS que a plataforma não envia.
    // Tenta entrar diretamente; se não der, explica o que desligar.
    const retry = await supabase.auth.signInWithPassword({ phone, password: input.password });
    if (retry.error || !retry.data.session) {
      throw new Error(
        'Conta criada, mas o Supabase exige confirmação por SMS. Desligue "Enable phone confirmations" em Authentication → Providers → Phone.'
      );
    }
    return toAppUser(retry.data.session.user)!;
  }
  return toAppUser(data.session.user)!;
}

/** Entrar com telemóvel (+258) ou email (o email só serve se a conta o tiver registado). */
export async function signInWithPhoneOrEmail(identifier: string, password: string): Promise<AppUser> {
  const id = identifier.trim();
  let phone: string | null = null;
  if (id.includes('@')) {
    const { data, error } = await supabase.rpc('login_phone_for_email', { p_email: id });
    if (error || !data) throw new Error('Telemóvel/email ou palavra-passe incorretos.');
    phone = `+${String(data).replace(/\D/g, '')}`;
  } else {
    phone = toMozE164(id);
    if (!phone) throw new Error('Introduza um telemóvel válido (9 dígitos) ou o seu email.');
  }
  const { data, error } = await supabase.auth.signInWithPassword({ phone, password });
  if (error || !data.session) throw new Error(friendlyAuthError(error?.message || 'Invalid login credentials'));
  return toAppUser(data.session.user)!;
}

/** Portal (papel) guardado no perfil do utilizador autenticado. */
export async function getMyPortal(uid: string): Promise<PortalKind> {
  const { data } = await supabase.from('profiles').select('role').eq('id', uid).maybeSingle();
  const role = String((data as { role?: string } | null)?.role || '');
  return role === 'cliente' || role === 'empresa' ? role : 'profissional';
}

export async function signOutApp() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

/** Identificador do utilizador com sessão iniciada (ou undefined). */
export async function getCurrentUid(): Promise<string | undefined> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id;
}

/** Token enviado ao servidor no cabeçalho Authorization. */
export async function getAccessToken(): Promise<string | undefined> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export function handleDbError(error: unknown, operationType: OperationType, path: string | null): never {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'object' && error && 'message' in error
        ? String((error as { message: unknown }).message)
        : String(error);
  const info = { error: message, operationType, path };
  console.error('Supabase Error: ', JSON.stringify(info));
  throw new Error(JSON.stringify(info));
}
