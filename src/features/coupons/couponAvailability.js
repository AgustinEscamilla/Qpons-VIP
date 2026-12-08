function formatDate(value) {
  if (!value) return '';
  const date = String(value).slice(0, 10);
  const [year, month, day] = date.split('-').map(Number);
  if (!year || !month || !day) return date;
  return new Date(year, month - 1, day).toLocaleDateString('es-MX');
}

export function formatCouponAvailability(coupon) {
  if (!coupon) return '';
  const start = formatDate(coupon.availableFrom);
  const end = formatDate(coupon.expiration);
  if (start && end) return `Disponible del ${start} al ${end}`;
  if (start) return `Disponible desde ${start}`;
  if (end) return `Disponible hasta ${end}`;
  return '';
}
