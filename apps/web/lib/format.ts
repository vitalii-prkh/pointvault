const dateTime = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});
const date = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeZone: 'UTC',
});
const integer = new Intl.NumberFormat('en-GB');

/**
 * Times are shown in UTC, so the server render doesn't depend on the server's time zone.
 */
export function formatDateTime(iso: string): string {
  return `${dateTime.format(new Date(iso))} UTC`;
}

export function formatDate(iso: string): string {
  return date.format(new Date(iso));
}

export function formatPoints(points: number): string {
  return integer.format(points);
}

/**
 * Earned points as +12, redeemed points as −30 (with a real minus sign).
 */
export function formatSignedPoints(
  type: 'EARN' | 'REDEEM',
  points: number,
): string {
  return `${type === 'REDEEM' ? '−' : '+'}${formatPoints(points)}`;
}

export function formatMoney(amountMinor: number, currency: string): string {
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency }).format(
    amountMinor / 100,
  );
}
