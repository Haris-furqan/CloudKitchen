/** Small display helpers for the rider pages. Ashir's file. */

export function money(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 'Rs. 0';
  return `Rs. ${n.toLocaleString('en-PK', { maximumFractionDigits: 0 })}`;
}

export function itemCount(order) {
  return (order.items || []).reduce((sum, i) => sum + Number(i.quantity || 0), 0);
}

export function itemsSummary(order) {
  return (order.items || []).map((i) => `${i.quantity} \u00d7 ${i.name}`).join(', ');
}

export function dateTime(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-PK', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

export function timeAgo(value, now = Date.now()) {
  const t = new Date(value).getTime();
  if (Number.isNaN(t)) return '';
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 10) return 'just now';
  if (s < 60) return `${s} seconds ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} minute${m === 1 ? '' : 's'} ago`;
  return dateTime(value);
}

export function mapsLink(lat, lng) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;
}
