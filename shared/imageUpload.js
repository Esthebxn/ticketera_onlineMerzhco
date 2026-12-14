export const defaultAdminImageMB = 32;
export const imageExtensions = new Map([
  ['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/webp', 'webp'], ['image/gif', 'gif'],
]);
export const imageFormatError = 'Elige una imagen JPG, PNG, WebP o GIF.';
export const imageSizeError = (limit) => `La imagen supera el límite de ${limit} MB por archivo.`;
