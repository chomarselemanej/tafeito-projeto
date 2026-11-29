const MAX_BI_RAW_BYTES = 2 * 1024 * 1024; // 2 MB raw file ceiling
const MAX_BI_DATA_URL_LENGTH = 390000; // Cabe com folga no limite de 400 mil caracteres da base de dados

export function validateBiImageFile(file: File): string | null {
  const allowedTypes = ['image/png', 'image/jpeg', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    return 'Formato inválido. Carregue apenas uma imagem PNG, JPG ou WebP do documento de identificação.';
  }
  if (file.size > MAX_BI_RAW_BYTES) {
    return 'Ficheiro demasiado grande. O tamanho máximo permitido para o documento é 2 MB.';
  }
  return null;
}

export function validateBiDataUrl(dataUrl: string): string | null {
  if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i.test(dataUrl)) {
    return 'Conteúdo de imagem inválido. Carregue novamente o ficheiro PNG, JPG ou WebP.';
  }
  if (dataUrl.length > MAX_BI_DATA_URL_LENGTH) {
    return 'A imagem comprimida excede o limite de armazenamento (390 KB). Reduza a resolução e tente novamente.';
  }
  return null;
}

export function sanitizeImageDataUrl(url: string | undefined): string {
  if (!url) return '';
  if (/^data:image\/(png|jpeg|webp|svg\+xml);(base64|utf8),/i.test(url)) {
    return url;
  }
  if (/^https:\/\//i.test(url)) {
    return url;
  }
  return '';
}

export function sanitizeExternalUrl(url: string | undefined): string {
  if (!url) return '#';
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'mailto:' || parsed.protocol === 'tel:') {
      return parsed.toString();
    }
  } catch {
    return '#';
  }
  return '#';
}

export const ID_DOCUMENT_TYPES = ['BI', 'Passaporte', 'DIRE'] as const;

export function idDocumentLabel(type: string | undefined): string {
  if (type === 'Passaporte') return 'Passaporte';
  if (type === 'DIRE') return 'DIRE (Documento de Identificação e Residência de Estrangeiro)';
  return 'Bilhete de Identidade (BI)';
}

export function idDocumentShortLabel(type: string | undefined): string {
  if (type === 'Passaporte') return 'Passaporte';
  if (type === 'DIRE') return 'DIRE';
  return 'BI';
}

export function todayIso(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Primeiro dia em que o documento ainda é aceite (amanhã). */
export function minExpiryIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Data de validade obrigatória; documentos expirados (ou que expiram hoje) são recusados. */
export function validateIdDocumentExpiry(expiry: string, label = 'documento'): string | null {
  if (!expiry || !/^\d{4}-\d{2}-\d{2}$/.test(expiry) || Number.isNaN(Date.parse(expiry))) {
    return `Indique a data de validade do ${label}.`;
  }
  if (expiry <= todayIso()) {
    return `A data de validade do ${label} está expirada ou inválida. Insira um documento dentro da validade.`;
  }
  if (expiry > '2100-12-31') {
    return 'Data de validade inválida.';
  }
  return null;
}

export function isIdDocumentExpired(expiry: string | undefined): boolean {
  return !expiry || expiry <= todayIso();
}

/** Normaliza o número: maiúsculas, sem espaços nem hífenes. */
export function normalizeIdDocumentNumber(value: string): string {
  return value.toUpperCase().replace(/[\s-]+/g, '');
}

/** BI: 12 dígitos + 1 letra. Passaporte: 6 a 12 alfanuméricos. DIRE: 5 a 20 alfanuméricos. */
export function validateIdDocumentNumber(type: string, value: string): string | null {
  const n = normalizeIdDocumentNumber(value);
  if (type === 'DIRE') {
    if (!/^[A-Z0-9]{5,20}$/.test(n)) {
      return 'Número de DIRE inválido. Use 5 a 20 letras/números.';
    }
    return null;
  }
  if (type === 'Passaporte') {
    if (!/^[A-Z0-9]{6,12}$/.test(n)) {
      return 'Número de passaporte inválido. Use 6 a 12 letras/números (sem símbolos).';
    }
    return null;
  }
  if (!/^\d{12}[A-Z]$/.test(n)) {
    return 'Número de BI inválido. Deve ter 12 dígitos seguidos de 1 letra (ex.: 110104598231B).';
  }
  return null;
}
