import { apiPost } from './client.js';

// Pide una firma autenticada y carga el archivo directamente a Cloudinary.
export const mediaApi = {
  async uploadAsset(asset, resourceType, token) {
    const signature = await apiPost('/auth/media/sign-upload', { resourceType }, token);
    const formData = new FormData();
    const fileName = asset.fileName || asset.uri?.split('/').pop() || `${resourceType}-${Date.now()}`;
    const mimeType = asset.mimeType || (resourceType === 'video' ? 'video/mp4' : 'image/jpeg');

    formData.append('api_key', signature.apiKey);
    formData.append('timestamp', String(signature.timestamp));
    formData.append('folder', signature.folder);
    formData.append('signature', signature.signature);

    if (asset.file) {
      formData.append('file', asset.file, fileName);
    } else {
      formData.append('file', { uri: asset.uri, name: fileName, type: mimeType });
    }

    let response;
    try {
      response = await fetch(`https://api.cloudinary.com/v1_1/${signature.cloudName}/${resourceType}/upload`, {
        method: 'POST',
        body: formData,
      });
    } catch {
      throw new Error('No se pudo conectar con el servicio de almacenamiento.');
    }

    const result = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(result?.error?.message || 'No se pudo guardar el archivo. Intenta con otro archivo.');
    }

    return result.secure_url;
  },
};
