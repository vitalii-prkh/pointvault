'use client';

import { useActionState } from 'react';
import {
  type ActionState,
  checkIn,
  createMember,
  recordPurchase,
  redeemReward,
} from '@/app/members/actions';
import { FormMessage } from '@/components/form-message';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const idle: ActionState = { status: 'idle' };

/**
 * React resets a form after its action runs. On an error, the action sends the typed values back, and
 * `defaultValue` puts them into the reset form, so the operator doesn't have to type them again.
 */
function previous(state: ActionState, name: string): string | undefined {
  return state.status === 'error' ? state.values?.[name] : undefined;
}

function Field({
  label,
  name,
  state,
  ...input
}: React.ComponentProps<typeof Input> & {
  label: string;
  name: string;
  state: ActionState;
}) {
  const id = `field-${name}`;

  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name={name}
        defaultValue={previous(state, name)}
        {...input}
      />
    </div>
  );
}

export function CreateMemberForm() {
  const [state, action, pending] = useActionState(createMember, idle);

  return (
    <form
      action={action}
      className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
    >
      <Field
        label="Name"
        name="displayName"
        state={state}
        required
        maxLength={100}
      />
      <Field label="Email" name="email" type="email" state={state} required />
      <Button type="submit" disabled={pending}>
        {pending ? 'Creating…' : 'Create member'}
      </Button>
      <div className="sm:col-span-3">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function PurchaseForm({ memberId }: { memberId: string }) {
  const [state, action, pending] = useActionState(recordPurchase, idle);

  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="memberId" value={memberId} />
      <Field
        label="Order number"
        name="orderId"
        state={state}
        required
        maxLength={100}
      />
      <Field
        label="Amount (EUR)"
        name="amount"
        type="number"
        inputMode="decimal"
        min="0.01"
        step="0.01"
        state={state}
        required
      />
      <Button type="submit" disabled={pending}>
        {pending ? 'Saving…' : 'Record purchase'}
      </Button>
      <FormMessage state={state} />
    </form>
  );
}

export function CheckInForm({ memberId }: { memberId: string }) {
  const [state, action, pending] = useActionState(checkIn, idle);

  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="memberId" value={memberId} />
      <Field
        label="Location (optional)"
        name="locationId"
        state={state}
        maxLength={100}
      />
      <Button type="submit" variant="outline" disabled={pending}>
        {pending ? 'Saving…' : 'Check in'}
      </Button>
      <FormMessage state={state} />
    </form>
  );
}

export function RedeemForm({
  memberId,
  idempotencyKey,
}: {
  memberId: string;
  idempotencyKey: string;
}) {
  const [state, action, pending] = useActionState(redeemReward, idle);

  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="memberId" value={memberId} />
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <Field
        label="Reward"
        name="rewardId"
        state={state}
        required
        maxLength={100}
      />
      <Field
        label="Points"
        name="points"
        type="number"
        min="1"
        step="1"
        state={state}
        required
      />
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? 'Redeeming…' : 'Redeem'}
      </Button>
      <FormMessage state={state} />
    </form>
  );
}
