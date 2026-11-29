import crypto from 'crypto';

export type OtpChannel = 'sms' | 'whatsapp';

interface OtpChallenge {
  phoneNormalized: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
  channel: OtpChannel | 'sandbox';
}

const otpStore = new Map<string, OtpChallenge>();
const verifiedTokens = new Map<string, { phoneNormalized: string; expiresAt: number }>();

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getOtpSecret(): string {
  return process.env.OTP_HMAC_SECRET || EPHEMERAL_SECRET;
}

export function normalizeMozMsisdn(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.startsWith('258') && digits.length >= 12) {
    return digits.slice(0, 12);
  }
  const local = digits.slice(-9);
  return `258${local}`;
}

function hashOtp(phoneNormalized: string, code: string): string {
  return crypto
    .createHmac('sha256', getOtpSecret())
    .update(`${phoneNormalized}:${code}`)
    .digest('hex');
}

export function getOtpConfigStatus(): {
  configured: boolean;
  provider: 'twilio' | 'africastalking' | 'meta_whatsapp' | 'sandbox';
} {
  if (
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    (process.env.TWILIO_FROM_NUMBER || process.env.TWILIO_WHATSAPP_FROM)
  ) {
    return { configured: true, provider: 'twilio' };
  }
  if (process.env.AT_API_KEY && process.env.AT_USERNAME) {
    return { configured: true, provider: 'africastalking' };
  }
  if (process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID) {
    return { configured: true, provider: 'meta_whatsapp' };
  }
  return { configured: false, provider: 'sandbox' };
}

async function dispatchRealOtp(params: {
  msisdn: string;
  code: string;
  channel: OtpChannel;
}): Promise<{ ok: boolean; providerLabel: string; error?: string }> {
  const e164 = `+${params.msisdn}`;
  const bodyText = `TáFeito Moçambique: o seu código de verificação é ${params.code}. Válido por 5 minutos.`;

  // 1) Meta WhatsApp Cloud API (when channel is whatsapp and configured)
  if (
    params.channel === 'whatsapp' &&
    process.env.WHATSAPP_ACCESS_TOKEN &&
    process.env.WHATSAPP_PHONE_NUMBER_ID
  ) {
    const resp = await fetch(
      `https://graph.facebook.com/v21.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: params.msisdn,
          type: 'template',
          template: {
            name: process.env.WHATSAPP_OTP_TEMPLATE || 'tafeito_otp',
            language: { code: 'pt_PT' },
            components: [
              {
                type: 'body',
                parameters: [{ type: 'text', text: params.code }],
              },
            ],
          },
        }),
      }
    );
    if (!resp.ok) {
      return {
        ok: false,
        providerLabel: 'WhatsApp Cloud API',
        error: 'Falha ao enviar código via WhatsApp Business API.',
      };
    }
    return { ok: true, providerLabel: 'WhatsApp' };
  }

  // 2) Twilio SMS or WhatsApp
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
    const useWa =
      params.channel === 'whatsapp' && Boolean(process.env.TWILIO_WHATSAPP_FROM);
    const from = useWa
      ? process.env.TWILIO_WHATSAPP_FROM!
      : process.env.TWILIO_FROM_NUMBER || '';

    if (from) {
      const to = useWa ? `whatsapp:${e164}` : e164;
      const form = new URLSearchParams({
        To: to,
        From: from,
        Body: bodyText,
      });
      const authHeader = Buffer.from(
        `${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`
      ).toString('base64');

      const resp = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authHeader}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: form.toString(),
        }
      );
      if (!resp.ok) {
        return {
          ok: false,
          providerLabel: useWa ? 'Twilio WhatsApp' : 'Twilio SMS',
          error: 'Falha ao enviar OTP pela operadora Twilio.',
        };
      }
      return { ok: true, providerLabel: useWa ? 'WhatsApp' : 'SMS' };
    }
  }

  // 3) Africa's Talking SMS (Mozambique)
  if (process.env.AT_API_KEY && process.env.AT_USERNAME) {
    const form = new URLSearchParams({
      username: process.env.AT_USERNAME,
      to: e164,
      message: bodyText,
      ...(process.env.AT_SENDER_ID ? { from: process.env.AT_SENDER_ID } : {}),
    });
    const resp = await fetch('https://api.africastalking.com/version1/messaging', {
      method: 'POST',
      headers: {
        apiKey: process.env.AT_API_KEY,
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    });
    if (!resp.ok) {
      return {
        ok: false,
        providerLabel: "Africa's Talking SMS",
        error: 'Falha ao enviar SMS OTP.',
      };
    }
    return { ok: true, providerLabel: 'SMS' };
  }

  return { ok: false, providerLabel: 'sandbox', error: 'No provider configured' };
}

export async function sendOtpChallenge(params: {
  rawPhone: string;
  channel: OtpChannel;
}): Promise<{
  ok: boolean;
  mode: 'live' | 'sandbox' | 'fallback';
  channelLabel: string;
  message: string;
  error?: string;
  /** Só existe em modo de contingência: o envio SMS/WhatsApp falhou e o código segue na resposta. */
  fallbackCode?: string;
}> {
  const msisdn = normalizeMozMsisdn(params.rawPhone);
  if (!/^2588[2-7]\d{7}$/.test(msisdn) && !/^258\d{9}$/.test(msisdn)) {
    return {
      ok: false,
      mode: 'sandbox',
      channelLabel: 'sandbox',
      message: '',
      error: 'Número moçambicano inválido. Introduza 9 dígitos (ex: 84 123 4567).',
    };
  }

  const status = getOtpConfigStatus();
  const code = status.configured ? String(crypto.randomInt(1000, 9999)) : '1234';

  if (status.configured) {
    let sent: { ok: boolean; providerLabel: string; error?: string };
    try {
      sent = await dispatchRealOtp({ msisdn, code, channel: params.channel });
    } catch (err) {
      console.error('OTP: erro de rede ao contactar o operador', err instanceof Error ? err.message : err);
      sent = { ok: false, providerLabel: 'operador', error: 'Erro de rede ao enviar o código.' };
    }
    if (!sent.ok) {
      // MODO DE CONTINGÊNCIA: o envio falhou, mas o utilizador nunca fica bloqueado.
      // O código continua a ser guardado (só o hash) e vai na resposta para ser mostrado no ecrã.
      console.warn(`OTP: envio falhou (${sent.providerLabel}); a ativar contingência automática.`);
      otpStore.set(msisdn, {
        phoneNormalized: msisdn,
        codeHash: hashOtp(msisdn, code),
        expiresAt: Date.now() + 10 * 60 * 1000,
        attempts: 0,
        channel: params.channel,
      });
      return {
        ok: true,
        mode: 'fallback',
        channelLabel: 'Código automático',
        message: `Não foi possível enviar o SMS/WhatsApp agora. Use o código automático ${code} para continuar.`,
        fallbackCode: code,
      };
    }

    otpStore.set(msisdn, {
      phoneNormalized: msisdn,
      codeHash: hashOtp(msisdn, code),
      expiresAt: Date.now() + 5 * 60 * 1000,
      attempts: 0,
      channel: params.channel,
    });

    return {
      ok: true,
      mode: 'live',
      channelLabel: sent.providerLabel,
      message: `Código de 4 dígitos enviado via ${sent.providerLabel} para +${msisdn}.`,
    };
  }

  // Sandbox mode when no SMS/WhatsApp provider credentials are configured yet
  otpStore.set(msisdn, {
    phoneNormalized: msisdn,
    codeHash: hashOtp(msisdn, '1234'),
    expiresAt: Date.now() + 10 * 60 * 1000,
    attempts: 0,
    channel: 'sandbox',
  });

  return {
    ok: true,
    mode: 'sandbox',
    channelLabel: 'Sandbox',
    message: 'Modo de teste ativo (sem credenciais SMS/WhatsApp): utilize o código 1234.',
  };
}

export function verifyOtpChallenge(params: {
  rawPhone: string;
  code: string;
}): { ok: boolean; otpToken?: string; error?: string } {
  const msisdn = normalizeMozMsisdn(params.rawPhone);
  const cleanCode = params.code.replace(/\D/g, '').slice(0, 4);
  if (cleanCode.length !== 4) {
    return { ok: false, error: 'O código OTP deve ter 4 dígitos.' };
  }

  const challenge = otpStore.get(msisdn);
  const status = getOtpConfigStatus();

  // Allow 1234 in sandbox if challenge expired/missing before server restart
  if (!challenge) {
    if (!status.configured && cleanCode === '1234') {
      const otpToken = crypto.randomBytes(24).toString('hex');
      verifiedTokens.set(otpToken, {
        phoneNormalized: msisdn,
        expiresAt: Date.now() + 15 * 60 * 1000,
      });
      return { ok: true, otpToken };
    }
    return { ok: false, error: 'Peça um novo código OTP antes de validar.' };
  }

  if (Date.now() > challenge.expiresAt) {
    otpStore.delete(msisdn);
    return { ok: false, error: 'Código OTP expirado. Clique em "Reenviar OTP".' };
  }

  if (challenge.attempts >= 5) {
    otpStore.delete(msisdn);
    return { ok: false, error: 'Demasiadas tentativas incorretas. Peça um novo código.' };
  }

  const expectedBuf = Buffer.from(challenge.codeHash, 'hex');
  const actualBuf = Buffer.from(hashOtp(msisdn, cleanCode), 'hex');
  const match =
    expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);

  if (!match) {
    challenge.attempts += 1;
    return { ok: false, error: 'Código OTP incorreto. Verifique e tente novamente.' };
  }

  otpStore.delete(msisdn);
  const otpToken = crypto.randomBytes(24).toString('hex');
  verifiedTokens.set(otpToken, {
    phoneNormalized: msisdn,
    expiresAt: Date.now() + 15 * 60 * 1000,
  });

  return { ok: true, otpToken };
}
