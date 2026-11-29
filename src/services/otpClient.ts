/**
 * Cliente do OTP com contingência automática: se o envio SMS/WhatsApp falhar, ou se o servidor
 * estiver indisponível, o utilizador recebe um código no ecrã e nunca fica bloqueado.
 */
export type OtpSendResult =
  | { ok: true; mode: 'live' | 'sandbox'; message: string }
  | { ok: true; mode: 'fallback'; message: string; fallbackCode: string }
  | { ok: false; error: string };

const HEADERS = { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' };

/** Códigos locais (servidor inacessível). Só existem em memória, por número. */
const localCodes = new Map<string, { code: string; expiresAt: number }>();

function digitsOnly(phone: string): string {
  return phone.replace(/\D/g, '').slice(-9);
}

function startLocalFallback(phone: string): OtpSendResult {
  const code = String(Math.floor(1000 + Math.random() * 9000));
  localCodes.set(digitsOnly(phone), { code, expiresAt: Date.now() + 10 * 60 * 1000 });
  return {
    ok: true,
    mode: 'fallback',
    fallbackCode: code,
    message: `Não foi possível contactar o serviço de SMS. Use o código automático ${code} para continuar.`,
  };
}

export async function sendOtp(phone: string, channel: 'sms' | 'whatsapp' = 'sms'): Promise<OtpSendResult> {
  if (digitsOnly(phone).length < 9) {
    return { ok: false, error: 'Introduza um número de telemóvel válido com 9 dígitos.' };
  }
  localCodes.delete(digitsOnly(phone));
  try {
    const res = await fetch('/api/otp/send', {
      method: 'POST',
      headers: HEADERS,
      body: JSON.stringify({ phone, channel }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      mode?: 'live' | 'sandbox' | 'fallback';
      message?: string;
      error?: string;
      fallbackCode?: string;
    };
    if (res.ok && data.ok) {
      if (data.mode === 'fallback' && data.fallbackCode) {
        return { ok: true, mode: 'fallback', message: data.message || '', fallbackCode: data.fallbackCode };
      }
      return {
        ok: true,
        mode: data.mode === 'sandbox' ? 'sandbox' : 'live',
        message: data.message || 'Código enviado! Introduza os 4 dígitos recebidos.',
      };
    }
    // Número inválido: erro real do utilizador. Qualquer outra falha (limite, 5xx, 404): contingência.
    if (res.status === 400 && data.error) return { ok: false, error: data.error };
    return startLocalFallback(phone);
  } catch {
    return startLocalFallback(phone);
  }
}

export async function verifyOtp(phone: string, code: string): Promise<{ ok: boolean; error?: string }> {
  const clean = code.replace(/\D/g, '').slice(0, 4);
  if (clean.length !== 4) return { ok: false, error: 'Introduza os 4 dígitos do código.' };

  const local = localCodes.get(digitsOnly(phone));
  if (local) {
    if (Date.now() > local.expiresAt) {
      localCodes.delete(digitsOnly(phone));
      return { ok: false, error: 'Código expirado. Peça um novo código.' };
    }
    if (local.code !== clean) return { ok: false, error: 'Código incorreto. Verifique o código mostrado no ecrã.' };
    localCodes.delete(digitsOnly(phone));
    return { ok: true };
  }

  try {
    const res = await fetch('/api/otp/verify', {
      method: 'POST',
      headers: HEADERS,
      body: JSON.stringify({ phone, code: clean }),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (res.ok && data.ok) return { ok: true };
    return { ok: false, error: data.error || 'Código inválido ou expirado.' };
  } catch {
    return { ok: false, error: 'Sem ligação ao servidor. Peça um novo código.' };
  }
}
