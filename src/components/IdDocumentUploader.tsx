import React, { useState } from 'react';
import { FileCheck2 } from 'lucide-react';
import type { IdDocumentType, KycStatus } from '../types/dajeito';
import {
  ID_DOCUMENT_TYPES,
  idDocumentLabel,
  idDocumentShortLabel,
  normalizeIdDocumentNumber,
  sanitizeImageDataUrl,
  validateBiDataUrl,
  validateBiImageFile,
  validateIdDocumentNumber,
} from '../utils/security';

interface IdDocumentUploaderProps {
  kycStatus: KycStatus;
  idDocumentUrl: string;
  idDocumentType?: IdDocumentType;
  idDocumentNumber?: string;
  /** Texto auxiliar por baixo do título. */
  helpText: string;
  onSubmit: (dataUrl: string, type: IdDocumentType, number: string) => void;
  onSubmitted?: (type: IdDocumentType) => void;
}

/** Formulário de validação de identidade: BI ou Passaporte (tipo + número + fotografia). */
export const IdDocumentUploader: React.FC<IdDocumentUploaderProps> = ({
  kycStatus,
  idDocumentUrl,
  idDocumentType,
  idDocumentNumber,
  helpText,
  onSubmit,
  onSubmitted,
}) => {
  const [docType, setDocType] = useState<IdDocumentType>(idDocumentType === 'Passaporte' ? 'Passaporte' : 'BI');
  const [docNumber, setDocNumber] = useState(idDocumentNumber || '');
  const [pendingImage, setPendingImage] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const currentImage = pendingImage || idDocumentUrl;
  const safeImage = sanitizeImageDataUrl(currentImage);
  const label = idDocumentLabel(docType);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    const fileErr = validateBiImageFile(file);
    if (fileErr) {
      setError(fileErr);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const dataErr = validateBiDataUrl(result);
      if (dataErr) {
        setError(dataErr);
        return;
      }
      setPendingImage(result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = () => {
    setError(null);
    const numErr = validateIdDocumentNumber(docType, docNumber);
    if (numErr) {
      setError(numErr);
      return;
    }
    if (!pendingImage) {
      setError(`Anexe uma fotografia do ${idDocumentShortLabel(docType)} antes de enviar.`);
      return;
    }
    onSubmit(pendingImage, docType, normalizeIdDocumentNumber(docNumber));
    setPendingImage('');
    onSubmitted?.(docType);
  };

  return (
    <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4">
      <div className="flex items-center gap-2">
        <FileCheck2 className="h-5 w-5 text-[#0052cc]" />
        <div>
          <p className="text-sm font-bold text-slate-900">
            Validação de identidade · {label} · Estado: {kycStatus}
          </p>
          <p className="text-xs text-slate-600">{helpText}</p>
        </div>
      </div>

      {error && (
        <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
          {error}
        </div>
      )}

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">Tipo de documento</label>
          <div className="flex gap-2" role="radiogroup" aria-label="Tipo de documento de identificação">
            {ID_DOCUMENT_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={docType === t}
                onClick={() => {
                  setDocType(t);
                  setError(null);
                }}
                className={`flex-1 rounded-lg border px-3 py-2 text-xs font-bold transition ${
                  docType === t
                    ? 'border-[#0052cc] bg-[#0052cc] text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:border-[#0052cc]'
                }`}
              >
                {t === 'BI' ? 'Bilhete de Identidade' : 'Passaporte'}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">
            Número do {idDocumentShortLabel(docType)}
          </label>
          <input
            type="text"
            value={docNumber}
            onChange={(e) => setDocNumber(e.target.value)}
            maxLength={20}
            autoComplete="off"
            placeholder={docType === 'BI' ? '110104598231B' : 'AB1234567'}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm uppercase focus:border-[#0052cc] focus:outline-none"
          />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <label className="cursor-pointer rounded-lg border border-[#0052cc] bg-white px-3.5 py-2 text-xs font-bold text-[#0052cc] hover:bg-blue-50">
          {safeImage ? `Trocar fotografia do ${idDocumentShortLabel(docType)}` : `Anexar fotografia do ${idDocumentShortLabel(docType)}`}
          <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleFile} />
        </label>
        <button
          type="button"
          onClick={handleSubmit}
          className="rounded-lg bg-[#0052cc] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#003e9c]"
        >
          Enviar para validação
        </button>
        {pendingImage && (
          <span className="text-[11px] font-bold text-amber-700">Imagem pronta — falta enviar.</span>
        )}
      </div>

      {docType === 'Passaporte' && (
        <p className="mt-2 text-[11px] text-slate-500">
          Fotografe a página de dados do passaporte (a que tem a foto e o número), bem iluminada e sem cortes.
        </p>
      )}

      {safeImage && (
        <img
          src={safeImage}
          alt={`${label} anexado`}
          className="mt-3 max-h-48 rounded-lg border border-slate-200 bg-white object-contain"
        />
      )}
    </div>
  );
};
