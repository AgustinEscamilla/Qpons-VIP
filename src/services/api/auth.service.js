import { apiGet, apiPatch, apiPost } from './client.js';
import { mediaApi } from './media.service.js';

// Servicios de autenticación para que la navegación dependa del rol real.
export const authApi = {
  login: (email, password) => apiPost('/auth/login', { email, password }),
  register: (payload) => apiPost('/auth/register', payload),
  verifyRegistration: (email, code) => apiPost('/auth/verify-registration', { email, code }),
  resendRegistrationCode: (email) => apiPost('/auth/resend-registration-code', { email }),
  me: (token) => apiGet('/auth/me', token),
  updateProfile: (token, payload) => apiPatch('/auth/profile', payload, token),
  uploadProfilePhoto: async (token, asset) => {
    const imageUrl = await mediaApi.uploadAsset(asset, 'image', token);
    return apiPost('/auth/profile/photo-url', { imageUrl }, token);
  },
  businessProfile: (token) => apiGet('/business/me', token),
};
