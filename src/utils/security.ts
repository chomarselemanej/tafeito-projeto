const MAX_BI_RAW_BYTES = 2 * 1024 * 1024; // 2 MB raw file ceiling
const MAX_BI_DATA_URL_LENGTH = 390000; // Fits Firestore 400k limit safely

export function validateBiImageFile(file: File): string | null {
  const allowedTypes = ['image/png', 'image/jpeg', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    return 'Formato inválido. Carregue apenas uma imagem PNG, JPG ou WebP do Bilhete de Identidade.';
  }
  if (file.size > MAX_BI_RAW_BYTES) {
    return 'Ficheiro demasiado grande. O tamanho máximo permitido para o BI é 2 MB.';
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
