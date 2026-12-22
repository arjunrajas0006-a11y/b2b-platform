const dateTime = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

export function formatDate(value) {
  return value ? dateTime.format(new Date(value)) : '—';
}

export function titleCase(value) {
  const text = String(value || '').replaceAll('_', ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatSize(bytes) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function getInitials(user) {
  return (user?.name || '?').trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
}

const dayOnly = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'UTC' });
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const quantity = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 3 });

/** For dates without a time, such as 2026-12-31. */
export function formatDay(value) {
  return value ? dayOnly.format(new Date(value)) : '—';
}

/** Display only. The backend calculates every amount. */
export function formatMoney(value) {
  return money.format(Number(value));
}

export function formatQuantity(value, unit) {
  return `${quantity.format(Number(value))} ${unit}`;
}

/** Today in India plus some days, as a date input value. */
export function dayFromNow(days = 0) {
  return new Date(Date.now() + (days * 24 + 5.5) * 3600 * 1000).toISOString().slice(0, 10);
}

/** Audit details as one line. */
export function describe(details) {
  return Object.entries(details || {})
    .filter(([, value]) => value !== null)
    .map(([key, value]) => `${titleCase(key)}: ${Array.isArray(value) ? value.join(', ') || 'none' : value}`)
    .join(' · ');
}
