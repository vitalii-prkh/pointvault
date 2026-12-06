import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LedgerTable } from '@/components/ledger-table';

const entry = {
  entryId: 'e-1',
  memberId: 'm-1',
  type: 'REDEEM' as const,
  points: 30,
  balanceAfter: 70,
  description: 'coffee',
  createdAt: '2026-12-05T10:30:00.000Z',
};

describe('LedgerTable', () => {
  it('shows a redeemed entry with a minus sign and its reward', () => {
    render(<LedgerTable entries={[entry]} />);

    expect(screen.getByText('Redeemed')).toBeDefined();
    expect(screen.getByText('coffee')).toBeDefined();
    expect(screen.getByText('−30')).toBeDefined();
    expect(screen.getByText('70')).toBeDefined();
  });

  it('says so when there are no entries', () => {
    render(<LedgerTable entries={[]} />);

    expect(screen.getByText('No points moved yet.')).toBeDefined();
  });
});
