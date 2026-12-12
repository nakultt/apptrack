export const STATUSES = ['wishlist', 'applied', 'interview', 'offer', 'rejected'];

export const STATUS_LABELS = {
  wishlist: 'Wishlist',
  applied: 'Applied',
  interview: 'Interview',
  offer: 'Offer',
  rejected: 'Rejected',
};

export function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** yyyy-mm-dd for <input type="date">, from an ISO string. */
export const toDateInput = (value) => (value ? new Date(value).toISOString().slice(0, 10) : '');

export function isOverdue(value) {
  if (!value) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return new Date(value) < today;
}
