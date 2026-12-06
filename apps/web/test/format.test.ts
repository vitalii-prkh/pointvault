import { describe, expect, it } from 'vitest';
import {
  formatDate,
  formatDateTime,
  formatMoney,
  formatPoints,
  formatSignedPoints,
} from '@/lib/format';

describe('format', () => {
  it('formats points with thousands separators', () => {
    expect(formatPoints(1234567)).toBe('1,234,567');
  });

  it('signs earned and redeemed points', () => {
    expect(formatSignedPoints('EARN', 50)).toBe('+50');
    expect(formatSignedPoints('REDEEM', 20)).toBe('−20');
  });

  it('formats minor units as money', () => {
    expect(formatMoney(1299, 'EUR')).toBe('€12.99');
  });

  it('shows dates and times in UTC', () => {
    expect(formatDate('2026-12-05T23:30:00.000Z')).toBe('5 Dec 2026');
    expect(formatDateTime('2026-12-05T10:30:00.000Z')).toBe(
      '5 Dec 2026, 10:30 UTC',
    );
  });
});
