import React, { useState } from 'react';
import { FileCheck2 } from 'lucide-react';
import type { IdDocumentType, KycStatus } from '../types/dajeito';
import { idDocumentLabel, isIdDocumentExpired, normalizeIdDocumentNumber } from '../utils/security';
import { IdDocumentFields, validateIdDocumentDraft, type IdDocumentDraft } from './IdDocumentFields';

interface IdDocumentUploaderProps {
  kycStatus: KycStatus;
  idDocumentUrl: string;
  idDocumentType?: IdDocumentType;
  idDocumentNumber?: string;
  idDocumentExpiry?: string;
  helpText: string;
  onSubmit: (dataUrl: string, type: IdDocumentType, number: string, expiry: string) => void;
  onSubmitted?: (type: IdDocumentType) => void;
}

/** Validação de identidade no painel: BI, Passaporte ou DIRE, com data de validade obrigatória. */
export const IdDocumentUploader: React.FC<IdDocumentUploaderProps> = ({
  kycStatus,
  idDocumentUrl,
  idDocumentType,
  idDocumentNumber,
  idDocumentExpiry,
  helpText,
  onSubmit,
  onSubmitted,
}) => {
  const [draft, setDraft] = useState<IdDocumentDraft>({
    type: idDocumentType ?? 'BI',
    number: idDocumentNumber ?? '',
    expiry: idDocumentExpiry ?? '',
    image: '',
  });
  const [error, setError] = useState<string | null>(null);
  const expired = Boolean(idDocumentUrl) && isIdDocumentExpired(idDocumentExpiry);

  const handleSubmit = () => {
    const err = validateIdDocumentDraft(draft);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    onSubmit(draft.image, draft.type, normalizeIdDocumentNumber(draft.number), draft.expiry);
    setDraft((d) => ({ ...d, image: '' }));
    onSubmitted?.(draft.type);
  };

  return (
    <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4">
      <div className="flex items-start gap-2">
        <FileCheck2 className="mt-0.5 h-5 w-5 shrink-0 text-[#0052cc]" />
        <div>
          <p className="text-sm font-bold text-slate-900">
            Verificação de Identidade · {idDocumentLabel(draft.type)} · Estado: {kycStatus}
          </p>
          <p className="text-xs text-slate-600">{helpText}</p>
          {idDocumentNumber && idDocumentExpiry && (
            <p className={`mt-1 text-xs font-bold ${expired ? 'text-red-700' : 'text-slate-600'}`}>
              Documento enviado: {idDocumentType ?? 'BI'} {idDocumentNumber} · Validade: {idDocumentExpiry}
              {expired ? ' (EXPIRADO — envie um documento válido)' : ''}
            </p>
          )}
        </div>
      </div>

      {error && (
        <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
          {error}
        </div>
      )}

      <div className="mt-3">
        <IdDocumentFields draft={draft} onChange={setDraft} currentImage={idDocumentUrl} idPrefix="dash-doc" />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleSubmit}
          className="rounded-lg bg-[#0052cc] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#003e9c]"
        >
          Enviar para validação
        </button>
        <span className="text-[11px] text-slate-500">
          Só poderá receber ofertas depois de o administrador aprovar a foto e a data de validade.
        </span>
      </div>
    </div>
  );
};
