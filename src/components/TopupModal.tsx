import React, { useEffect, useState } from 'react';
import { Coins, X } from 'lucide-react';
import { COIN_PACKAGES } from '../data/dajeitoData';
import type {
  BusinessConfig,
  CoinTransaction,
  MobileWalletProvider,
  WalletTransaction,
} from '../types/dajeito';

interface TopupModalProps {
  open: boolean;
  initialAmount: number;
  businessConfig?: BusinessConfig;
  onClose: () => void;
  onTopupSuccess: (
    newBalanceMzn: number,
    tx: WalletTransaction,
    newCoinsBalance: number,
    coinTx: CoinTransaction,
    message: string
  ) => void;
}

export const TopupModal: React.FC<TopupModalProps> = ({
  open,
  initialAmount,
  businessConfig,
  onClose,
  onTopupSuccess,
}) => {
  const [selectedPkgId, setSelectedPkgId] = useState('coin-120');
  const [provider, setProvider] = useState<MobileWalletProvider>('mpesa');
  const [msisdn, setMsisdn] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const match =
      COIN_PACKAGES.find((p) => p.priceMzn === initialAmount) ||
      (initialAmount <= 250
        ? COIN_PACKAGES[0]
        : initialAmount >= 900
          ? COIN_PACKAGES[2]
          : COIN_PACKAGES[1]);
    setSelectedPkgId(match.id);
    setError(null);
  }, [open, initialAmount]);

  if (!open) return null;

  const selectedPkg = COIN_PACKAGES.find((p) => p.id === selectedPkgId) ?? COIN_PACKAGES[1];

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (msisdn.replace(/\D/g, '').length < 9) {
      setError('Digite o seu número com 9 dígitos (84 / 85 / 86 / 87...) para receber o pedido de PIN.');
      return;
    }

    setSubmitting(true);
    try {
      const { auth } = await import('../firebase');
      const idToken = await auth.currentUser?.getIdToken().catch(() => undefined);
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (idToken) {
        headers.Authorization = `Bearer ${idToken}`;
      }
      const res = await fetch('/api/wallet/topup', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          coinPackageId: selectedPkg.id,
          amountMzn: selectedPkg.priceMzn,
          provider,
          msisdn,
        }),
      });
      const data = (await res.json()) as {
        walletBalanceMzn?: number;
        transaction?: WalletTransaction;
        coinsBalance?: number;
        coinTransaction?: CoinTransaction;
        message?: string;
        error?: string;
      };
      if (
        !res.ok ||
        data.walletBalanceMzn === undefined ||
        !data.transaction ||
        data.coinsBalance === undefined ||
        !data.coinTransaction
      ) {
        throw new Error(data.error || 'Erro ao confirmar carregamento.');
      }
      onTopupSuccess(
        data.walletBalanceMzn,
        data.transaction,
        data.coinsBalance,
        data.coinTransaction,
        data.message || `Compra de ${selectedPkg.coins} Moedas confirmada.`
      );
      setMsisdn('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao processar pagamento.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 hover:text-slate-700"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-1 flex items-center gap-2">
          <Coins className="h-5 w-5 text-amber-600" />
          <h3 className="text-xl font-extrabold text-slate-900">
            Depositar Meticais &amp; Comprar Moedas
          </h3>
        </div>
        <p className="mb-4 text-xs text-slate-500">
          Carregue a sua carteira profissional via M-Pesa, e-Mola ou mKesh para aceitar tarefas e
          desbloquear contactos de clientes.
        </p>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={(e) => void handleConfirm(e)}>
          <label className="mb-1.5 block text-xs font-bold text-slate-700">
            Escolha o pacote de Moedas
          </label>
          <div className="mb-4 space-y-2">
            {COIN_PACKAGES.map((pkg) => {
              const active = selectedPkgId === pkg.id;
              return (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => setSelectedPkgId(pkg.id)}
                  className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition ${
                    active
                      ? 'border-2 border-[#0052cc] bg-blue-50'
                      : 'border-slate-200 bg-white hover:border-[#0052cc]'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold text-slate-900">
                        {pkg.coins} Moedas
                      </span>
                      {pkg.popular && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                          Mais Popular
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500">{pkg.label}</p>
                  </div>
                  <span className="text-base font-extrabold text-[#003e9c]">
                    {pkg.priceMzn.toLocaleString('pt-PT')} MT
                  </span>
                </button>
              );
            })}
          </div>

          <label className="mb-1.5 block text-xs font-bold text-slate-700">
            Escolha o método nacional
          </label>
          <div className="mb-4 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setProvider('mpesa')}
              className={
                provider === 'mpesa'
                  ? 'rounded-lg border-2 border-red-500 bg-red-50 py-2 text-xs font-extrabold text-red-700'
                  : 'rounded-lg border border-slate-300 py-2 text-xs font-extrabold text-slate-700'
              }
            >
              M-Pesa
            </button>
            <button
              type="button"
              onClick={() => setProvider('emola')}
              className={
                provider === 'emola'
                  ? 'rounded-lg border-2 border-orange-500 bg-orange-50 py-2 text-xs font-extrabold text-orange-700'
                  : 'rounded-lg border border-slate-300 py-2 text-xs font-extrabold text-slate-700'
              }
            >
              e-Mola
            </button>
            <button
              type="button"
              onClick={() => setProvider('mkesh')}
              className={
                provider === 'mkesh'
                  ? 'rounded-lg border-2 border-emerald-500 bg-emerald-50 py-2 text-xs font-extrabold text-emerald-700'
                  : 'rounded-lg border border-slate-300 py-2 text-xs font-extrabold text-slate-700'
              }
            >
              mKesh
            </button>
          </div>

          <label className="mb-1 block text-xs font-bold text-slate-700">
            Número de Telemóvel para confirmar PIN
          </label>
          <input
            type="tel"
            value={msisdn}
            onChange={(e) => setMsisdn(e.target.value)}
            placeholder="84 / 85 / 86 / 87..."
            className="mb-4 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0052cc] focus:outline-none"
          />

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-[#0052cc] py-3 text-sm font-bold text-white transition hover:bg-[#003e9c] disabled:opacity-60"
          >
            {submitting
              ? 'A confirmar depósito...'
              : `Depositar ${selectedPkg.priceMzn.toLocaleString('pt-PT')} MT e Receber ${selectedPkg.coins} Moedas`}
          </button>
          <p className="mt-2.5 text-center text-[11px] text-slate-500">
            Suporte / Confirmação TáFeito:{' '}
            <strong className="text-slate-700">
              {businessConfig?.supportPhone ?? '+258 879251295 / 852251295'}
            </strong>{' '}
            · {businessConfig?.supportEmail ?? 'chomarselemanej@gmail.com'}
          </p>
        </form>
      </div>
    </div>
  );
};
