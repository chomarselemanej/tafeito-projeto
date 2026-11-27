import crypto from 'crypto';
import type { MobileWalletProvider } from '../types/dajeito.ts';

export function getPaymentProvidersStatus(): {
  mpesaConfigured: boolean;
  mpesaEnvironment: 'sandbox' | 'production';
  emolaConfigured: boolean;
} {
  const mpesaConfigured = Boolean(
    process.env.MPESA_API_KEY &&
      process.env.MPESA_PUBLIC_KEY &&
      process.env.MPESA_SERVICE_PROVIDER_CODE
  );
  const emolaConfigured = Boolean(
    process.env.EMOLA_API_URL &&
      process.env.EMOLA_API_KEY &&
      process.env.EMOLA_MERCHANT_CODE
  );
  return {
    mpesaConfigured,
    mpesaEnvironment:
      process.env.MPESA_ENV === 'production' ? 'production' : 'sandbox',
    emolaConfigured,
  };
}

function formatPublicPem(rawKey: string): string {
  const trimmed = rawKey.trim().replace(/\\n/g, '\n');
  if (trimmed.includes('BEGIN PUBLIC KEY')) return trimmed;
  const wrapped = trimmed.match(/.{1,64}/g)?.join('\n') || trimmed;
  return `-----BEGIN PUBLIC KEY-----\n${wrapped}\n-----END PUBLIC KEY-----`;
}

function generateMpesaBearerToken(apiKey: string, publicKey: string): string {
  const pem = formatPublicPem(publicKey);
  const encrypted = crypto.publicEncrypt(
    {
      key: pem,
      padding: crypto.constants.RSA_PKCS1_PADDING,
    },
    Buffer.from(apiKey, 'utf8')
  );
  return encrypted.toString('base64');
}

function normalizeCustomerMsisdn(rawMsisdn: string): string {
  const digits = rawMsisdn.replace(/\D/g, '');
  if (digits.startsWith('258') && digits.length >= 12) {
    return digits.slice(0, 12);
  }
  return `258${digits.slice(-9)}`;
}

export interface ChargeMobileWalletResult {
  ok: boolean;
  mode: 'live' | 'sandbox';
  reference: string;
  providerTransactionId?: string;
  error?: string;
}

export async function chargeMobileWallet(params: {
  provider: MobileWalletProvider;
  msisdn: string;
  amountMzn: number;
  reference: string;
}): Promise<ChargeMobileWalletResult> {
  const status = getPaymentProvidersStatus();
  const customerMsisdn = normalizeCustomerMsisdn(params.msisdn);

  // 1) Real Vodacom M-Pesa Mozambique C2B Single-Stage
  if (params.provider === 'mpesa' && status.mpesaConfigured) {
    try {
      const bearer = generateMpesaBearerToken(
        process.env.MPESA_API_KEY!,
        process.env.MPESA_PUBLIC_KEY!
      );
      const baseUrl =
        status.mpesaEnvironment === 'production'
          ? 'https://api.vm.co.mz:18352'
          : 'https://api.sandbox.vm.co.mz:18352';

      const resp = await fetch(`${baseUrl}/ipg/v1x/c2bPayment/singleStage/`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${bearer}`,
          'Content-Type': 'application/json',
          Origin: process.env.MPESA_ORIGIN || process.env.APP_URL || 'https://tafeito.co.mz',
        },
        body: JSON.stringify({
          input_TransactionReference: params.reference.replace(/[^a-zA-Z0-9]/g, '').slice(0, 20),
          input_CustomerMSISDN: customerMsisdn,
          input_Amount: String(params.amountMzn),
          input_ThirdPartyReference: params.reference.slice(0, 20),
          input_ServiceProviderCode: process.env.MPESA_SERVICE_PROVIDER_CODE!,
        }),
      });

      const payload = (await resp.json().catch(() => ({}))) as {
        output_ResponseCode?: string;
        output_ResponseDesc?: string;
        output_TransactionID?: string;
      };

      if (!resp.ok || payload.output_ResponseCode !== 'INS-0') {
        return {
          ok: false,
          mode: 'live',
          reference: params.reference,
          error:
            payload.output_ResponseDesc ||
            'Pagamento M-Pesa não confirmado pelo cliente no telemóvel.',
        };
      }

      return {
        ok: true,
        mode: 'live',
        reference: params.reference,
        providerTransactionId: payload.output_TransactionID,
      };
    } catch {
      return {
        ok: false,
        mode: 'live',
        reference: params.reference,
        error: 'Erro de comunicação com o gateway M-Pesa Vodacom.',
      };
    }
  }

  // 2) Real Movitel e-Mola C2B Merchant API
  if (params.provider === 'emola' && status.emolaConfigured) {
    try {
      const resp = await fetch(process.env.EMOLA_API_URL!, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.EMOLA_API_KEY!}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          merchantCode: process.env.EMOLA_MERCHANT_CODE!,
          msisdn: customerMsisdn,
          amount: params.amountMzn,
          currency: 'MZN',
          reference: params.reference,
          secret: process.env.EMOLA_SECRET || '',
        }),
      });
      const payload = (await resp.json().catch(() => ({}))) as {
        success?: boolean;
        status?: string;
        transactionId?: string;
        message?: string;
      };
      const approved = resp.ok && (payload.success === true || payload.status === 'SUCCESS');
      if (!approved) {
        return {
          ok: false,
          mode: 'live',
          reference: params.reference,
          error: payload.message || 'Pagamento e-Mola recusado ou cancelado.',
        };
      }
      return {
        ok: true,
        mode: 'live',
        reference: params.reference,
        providerTransactionId: payload.transactionId,
      };
    } catch {
      return {
        ok: false,
        mode: 'live',
        reference: params.reference,
        error: 'Erro de comunicação com o gateway Movitel e-Mola.',
      };
    }
  }

  // 3) Sandbox mode while operator credentials are not configured yet
  return {
    ok: true,
    mode: 'sandbox',
    reference: params.reference,
  };
}
