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
}

export function toAppUser(user: User | null | undefined): AppUser | null {
  if (!user) return null;
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  return {
    uid: user.id,
    email: user.email ?? '',
    emailVerified: Boolean(user.email_confirmed_at) || meta.email_verified === true,
    displayName: String(meta.full_name || meta.name || user.email?.split('@')[0] || ''),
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
