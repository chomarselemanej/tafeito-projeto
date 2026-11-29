import React, { useState } from 'react';
import type { IdDocumentType } from '../types/dajeito';
import {
  ID_DOCUMENT_TYPES,
  idDocumentShortLabel,
  minExpiryIso,
  normalizeIdDocumentNumber,
  sanitizeImageDataUrl,
  validateBiDataUrl,
  validateBiImageFile,
  validateIdDocumentExpiry,
  validateIdDocumentNumber,
} from '../utils/security';

export interface IdDocumentDraft {
  type: IdDocumentType;
  number: string;
  expiry: string;
  /** Imagem nova ainda não enviada (data URL). */
  image: string;
}

export const EMPTY_ID_DOCUMENT_DRAFT: IdDocumentDraft = { type: 'BI', number: '', expiry: '', image: '' };

/** Valida tipo, número, validade (obrigatória, não expirada) e a fotografia. */
export function validateIdDocumentDraft(d: IdDocumentDraft, existingImage = ''): string | null {
  const label = idDocumentShortLabel(d.type);
  const numErr = validateIdDocumentNumber(d.type, d.number);
  if (numErr) return numErr;
  const expErr = validateIdDocumentExpiry(d.expiry, label);
  if (expErr) return expErr;
  if (!d.image && !existingImage) return `Anexe uma fotografia nítida do ${label}.`;
  if (!d.image) return `Anexe de novo a fotografia do ${label} (obrigatória a cada envio).`;
  return null;
}

export const TYPE_BUTTON_LABEL: Record<IdDocumentType, string> = {
  BI: 'Bilhete de Identidade',
  Passaporte: 'Passaporte',
  DIRE: 'DIRE',
};

interface Props {
  draft: IdDocumentDraft;
  onChange: (next: IdDocumentDraft) => void;
  /** Imagem já guardada (só para pré-visualizar). */
  currentImage?: string;
  idPrefix?: string;
}

/** Campos da validação de identidade: tipo (BI, Passaporte ou DIRE), número, validade e foto. */
export const IdDocumentFields: React.FC<Props> = ({ draft, onChange, currentImage = '', idPrefix = 'doc' }) => {
  const [fileError, setFileError] = useState<string | null>(null);
  const short = idDocumentShortLabel(draft.type);
  const preview = sanitizeImageDataUrl(draft.image || currentImage);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFileError(null);
    const fileErr = validateBiImageFile(file);
    if (fileErr) {
      setFileError(fileErr);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const dataErr = validateBiDataUrl(result);
      if (dataErr) {
        setFileError(dataErr);
        return;
      }
      onChange({ ...draft, image: result });
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-3">
      <div>
        <label className="mb-1 block text-xs font-bold text-slate-700">Tipo de Documento *</label>
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Tipo de documento de identificação">
          {ID_DOCUMENT_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={draft.type === t}
              onClick={() => onChange({ ...draft, type: t })}
              className={`rounded-lg border px-2 py-2 text-xs font-bold transition ${
                draft.type === t
                  ? 'border-[#0052cc] bg-[#0052cc] text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:border-[#0052cc]'
              }`}
            >
              {TYPE_BUTTON_LABEL[t]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${idPrefix}-number`} className="mb-1 block text-xs font-bold text-slate-700">
            Número do Documento *
          </label>
          <input
            id={`${idPrefix}-number`}
            type="text"
            value={draft.number}
            onChange={(e) => onChange({ ...draft, number: normalizeIdDocumentNumber(e.target.value) })}
            maxLength={20}
            autoComplete="off"
            placeholder={draft.type === 'BI' ? '110104598231B' : draft.type === 'Passaporte' ? 'AB1234567' : 'DIRE12345'}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm uppercase focus:border-[#0052cc] focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-expiry`} className="mb-1 block text-xs font-bold text-slate-700">
            Data de Validade *
          </label>
          <input
            id={`${idPrefix}-expiry`}
            type="date"
            min={minExpiryIso()}
            value={draft.expiry}
            onChange={(e) => onChange({ ...draft, expiry: e.target.value })}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-bold text-slate-700">Foto nítida do {short} *</label>
        <label className="inline-block cursor-pointer rounded-lg border border-[#0052cc] bg-white px-3.5 py-2 text-xs font-bold text-[#0052cc] hover:bg-blue-50">
          {draft.image ? `Trocar fotografia do ${short}` : `Anexar fotografia do ${short}`}
          <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleFile} />
        </label>
        {draft.image && <span className="ml-2 text-[11px] font-bold text-emerald-700">Imagem anexada ✓</span>}
        {fileError && <p className="mt-1 text-[11px] font-bold text-red-700">{fileError}</p>}
        {draft.type === 'Passaporte' && (
          <p className="mt-1 text-[11px] text-slate-500">
            Fotografe a página de dados (com a foto e o número), bem iluminada e sem cortes.
          </p>
        )}
        {preview && (
          <img
            src={preview}
            alt={`${short} anexado`}
            className="mt-2 max-h-40 rounded-lg border border-slate-200 bg-white object-contain"
          />
        )}
      </div>
    </div>
  );
};
