import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Só corre no servidor. NUNCA importar este ficheiro a partir de código do browser.
const URL = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
const ANON_KEY = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();
const SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

let anonClient: SupabaseClient | null = null;
let adminClient: SupabaseClient | null = null;

/** Cliente sem privilégios: serve para validar o token de quem faz o pedido. */
export function getSupabaseAnonClient(): SupabaseClient | null {
  if (!URL || !ANON_KEY) return null;
  anonClient ??= createClient(URL, ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  return anonClient;
}

/** Cliente com chave de serviço: contorna as regras. Usar só para creditar moedas. */
export function getSupabaseAdminClient(): SupabaseClient | null {
  if (!URL || !SERVICE_ROLE_KEY) return null;
  adminClient ??= createClient(URL, SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  return adminClient;
}

export interface TopupCredit {
  userId: string;
  walletMzn: number;
  coins: number;
  walletTxId: string;
  coinTxId: string;
  walletLabel: string;
  walletDetail: string;
  coinLabel: string;
  coinDetail: string;
  provider: string;
  amountMzn: number;
}

/** Credita moedas na base de dados depois de o pagamento ser confirmado. Idempotente. */
export async function creditTopupInDb(c: TopupCredit): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseAdminClient();
  if (!client) return { ok: false, error: 'SUPABASE_SERVICE_ROLE_KEY não configurada.' };
  const { error } = await client.rpc('credit_topup', {
    p_user: c.userId,
    p_wallet_delta: c.walletMzn,
    p_coins: c.coins,
    p_wallet_tx_id: c.walletTxId,
    p_coin_tx_id: c.coinTxId,
    p_wallet_label: c.walletLabel,
    p_wallet_detail: c.walletDetail,
    p_coin_label: c.coinLabel,
    p_coin_detail: c.coinDetail,
    p_provider: c.provider,
    p_amount_mzn: c.amountMzn,
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}
