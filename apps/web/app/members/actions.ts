'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { api } from '@/lib/api';

export type ActionState =
  | { status: 'idle' }
  | { status: 'success'; message: string }
  | { status: 'error'; message: string; values?: Record<string, string> };

const uuid = z.uuid();

const createMemberSchema = z.object({
  email: z.email('Enter a valid email address.'),
  displayName: z.string().trim().min(1, 'Enter a name.').max(100),
});

const purchaseSchema = z.object({
  memberId: uuid,
  orderId: z.string().trim().min(1, 'Enter the order number.').max(100),
  // The operator types an amount like 12.99; the API takes minor units (1299).
  amount: z.coerce
    .number<string>()
    .positive('Enter an amount above zero.')
    .transform((amount) => Math.round(amount * 100)),
});

const checkInSchema = z.object({
  memberId: uuid,
  locationId: z.string().trim().max(100).optional(),
});

const redeemSchema = z.object({
  memberId: uuid,
  rewardId: z.string().trim().min(1, 'Enter the reward.').max(100),
  points: z.coerce
    .number<string>()
    .int('Points must be a whole number.')
    .positive('Enter at least 1 point.')
    .max(1_000_000),
  idempotencyKey: uuid,
});

/**
 * The submitted text fields. These forms have no file inputs, so anything else becomes an empty string.
 */
function fields(formData: FormData): Record<string, string> {
  return Object.fromEntries(
    [...formData.entries()].map(([key, value]) => [
      key,
      typeof value === 'string' ? value : '',
    ]),
  );
}

function invalid(
  error: z.ZodError,
  values: Record<string, string>,
): ActionState {
  return { status: 'error', message: error.issues[0].message, values };
}

function unavailable(values: Record<string, string>): ActionState {
  return {
    status: 'error',
    message: 'The API did not accept the request. Try again in a moment.',
    values,
  };
}

export async function createMember(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const values = fields(formData);
  const parsed = createMemberSchema.safeParse(values);

  if (!parsed.success) {
    return invalid(parsed.error, values);
  }

  const { data, response } = await api.POST('/api/members', {
    body: parsed.data,
  });

  if (response.status === 409) {
    return {
      status: 'error',
      message: 'A member with this email already exists.',
      values,
    };
  }

  if (!data) {
    return unavailable(values);
  }

  // Outside any try/catch: redirect() works by throwing.
  redirect(`/members/${data.id}`);
}

export async function recordPurchase(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const values = fields(formData);
  const parsed = purchaseSchema.safeParse(values);

  if (!parsed.success) {
    return invalid(parsed.error, values);
  }

  const { memberId, orderId, amount } = parsed.data;
  // The order number is the API's idempotency key: submitting the same order twice pays the bonus once.
  const { response } = await api.POST('/api/activity/purchase', {
    body: { memberId, orderId, amountMinor: amount, currency: 'EUR' },
  });

  if (!response.ok) {
    return unavailable(values);
  }

  revalidatePath(`/members/${memberId}`);

  return {
    status: 'success',
    message: `Purchase ${orderId} recorded.`,
  };
}

export async function checkIn(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const values = fields(formData);
  const parsed = checkInSchema.safeParse(values);

  if (!parsed.success) {
    return invalid(parsed.error, values);
  }

  const { memberId, locationId } = parsed.data;
  const { response } = await api.POST('/api/activity/check-in', {
    body: { memberId, locationId: locationId || undefined },
  });

  if (!response.ok) {
    return unavailable(values);
  }

  revalidatePath(`/members/${memberId}`);

  return {
    status: 'success',
    message: 'Check-in recorded.',
  };
}

export async function redeemReward(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const values = fields(formData);
  const parsed = redeemSchema.safeParse(values);

  if (!parsed.success) {
    return invalid(parsed.error, values);
  }

  const { memberId, rewardId, points, idempotencyKey } = parsed.data;
  // The page renders a new key each time, so a double click or a retried submit is applied once.
  const { response } = await api.POST('/api/wallet/redeem', {
    body: { memberId, rewardId, points },
    params: { header: { 'Idempotency-Key': idempotencyKey } },
  });

  if (response.status === 409) {
    return {
      status: 'error',
      message: 'Not enough points for this reward.',
      values,
    };
  }

  if (!response.ok) {
    return unavailable(values);
  }

  revalidatePath(`/members/${memberId}`);

  return {
    status: 'success',
    message: `Redeemed ${points} points for ${rewardId}.`,
  };
}
