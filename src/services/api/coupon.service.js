import { apiPost } from './client.js';

export const couponApi = {
  redeem: (couponId, qrToken, accessToken) => apiPost(`/business/coupons/${couponId}/redeem`, { qrToken }, accessToken),
};
