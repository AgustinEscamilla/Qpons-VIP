// Cada promoción tiene un token aleatorio emitido por el backend.
export function getCouponQrValue(coupon) {
  if (!coupon?.id || !coupon?.qrToken) return '';
  return JSON.stringify({
    app: 'QPONS-VIP',
    type: 'coupon',
    couponId: Number(coupon.id),
    qrToken: coupon.qrToken,
  });
}

export function parseCouponQrValue(value) {
  try {
    const payload = JSON.parse(String(value || ''));
    if (payload?.app !== 'QPONS-VIP' || payload?.type !== 'coupon') return null;
    const couponId = Number(payload.couponId);
    if (!Number.isSafeInteger(couponId) || couponId <= 0 || typeof payload.qrToken !== 'string' || !payload.qrToken.trim()) return null;
    return { couponId, qrToken: payload.qrToken.trim() };
  } catch {
    return null;
  }
}
