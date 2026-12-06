// @vitest-environment node
import { revalidatePath } from 'next/cache';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createMember,
  recordPurchase,
  redeemReward,
} from '@/app/members/actions';
import { api } from '@/lib/api';

vi.mock('@/lib/api', () => ({ api: { POST: vi.fn() } }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));

const post = vi.mocked(api.POST);
const memberId = '3f2b8a5e-6c1d-4e7a-9b0f-1a2b3c4d5e6f';
const idempotencyKey = '9c1e7a52-3b4d-4f6a-8e2c-0d1b2a3c4e5f';
const idle = { status: 'idle' } as const;

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

/** The parts of an openapi-fetch result the actions read. */
function apiResult(status: number, data?: unknown) {
  return { data, response: new Response(null, { status }) } as never;
}

describe('Server Actions', () => {
  beforeEach(() => vi.clearAllMocks());

  it('redeemReward sends the Idempotency-Key and refreshes the member page', async () => {
    post.mockResolvedValue(apiResult(201, {}));

    const state = await redeemReward(
      idle,
      form({ memberId, rewardId: 'coffee', points: '20', idempotencyKey }),
    );

    expect(post).toHaveBeenCalledWith('/api/wallet/redeem', {
      body: { memberId, rewardId: 'coffee', points: 20 },
      params: { header: { 'Idempotency-Key': idempotencyKey } },
    });
    expect(revalidatePath).toHaveBeenCalledWith(`/members/${memberId}`);
    expect(state).toEqual({
      status: 'success',
      message: 'Redeemed 20 points for coffee.',
    });
  });

  it('redeemReward turns a 409 into a readable error and keeps the input', async () => {
    post.mockResolvedValue(apiResult(409));

    const state = await redeemReward(
      idle,
      form({ memberId, rewardId: 'tv', points: '500', idempotencyKey }),
    );

    expect(state).toMatchObject({
      status: 'error',
      message: 'Not enough points for this reward.',
      values: { points: '500' },
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('redeemReward rejects 0 points without calling the API', async () => {
    const state = await redeemReward(
      idle,
      form({ memberId, rewardId: 'coffee', points: '0', idempotencyKey }),
    );

    expect(state).toMatchObject({
      status: 'error',
      message: 'Enter at least 1 point.',
    });
    expect(post).not.toHaveBeenCalled();
  });

  it('recordPurchase sends the amount in minor units', async () => {
    post.mockResolvedValue(apiResult(202, {}));

    await recordPurchase(
      idle,
      form({ memberId, orderId: 'A-1', amount: '12.99' }),
    );

    expect(post).toHaveBeenCalledWith('/api/activity/purchase', {
      body: { memberId, orderId: 'A-1', amountMinor: 1299, currency: 'EUR' },
    });
  });

  it('createMember reports a duplicate email', async () => {
    post.mockResolvedValue(apiResult(409));

    const state = await createMember(
      idle,
      form({ displayName: 'Ann', email: 'ann@example.com' }),
    );

    expect(state).toMatchObject({
      status: 'error',
      message: 'A member with this email already exists.',
    });
  });
});
