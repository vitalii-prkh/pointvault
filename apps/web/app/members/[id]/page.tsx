import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { randomUUID } from 'node:crypto';
import { cache } from 'react';
import { ActivityFeed } from '@/components/activity-feed';
import { LedgerTable } from '@/components/ledger-table';
import {
  CheckInForm,
  PurchaseForm,
  RedeemForm,
} from '@/components/member-forms';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { api } from '@/lib/api';
import { formatDateTime, formatPoints } from '@/lib/format';

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ cursor?: string }>;
};

/**
 * cache(): generateMetadata and the page both need the member; this makes it one API call per request.
 */
const loadMember = cache(async (id: string) => {
  const { data, response } = await api.GET('/api/members/{id}', {
    params: { path: { id } },
  });

  // 400: not a UUID, 404: no such member. Both are "not found" for the operator.
  if (response.status === 400 || response.status === 404) notFound();
  if (!data) throw new Error('Could not load the member');

  return data;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const member = await loadMember((await params).id);

  return { title: member.displayName };
}

export default async function MemberPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { cursor } = await searchParams;

  // Four independent API calls, in parallel.
  const [member, wallet, ledger, activity] = await Promise.all([
    loadMember(id),
    api.GET('/api/wallet/{memberId}', { params: { path: { memberId: id } } }),
    api.GET('/api/wallet/{memberId}/entries', {
      params: { path: { memberId: id }, query: { cursor, limit: 10 } },
    }),
    api.GET('/api/activity', {
      params: { query: { memberId: id, limit: 10 } },
    }),
  ]);

  if (!wallet.data || !ledger.data || !activity.data) {
    throw new Error('Could not load the wallet or the activity');
  }

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            href="/members"
            className="text-muted-foreground text-sm hover:underline"
          >
            ← Members
          </Link>
          <h1 className="text-2xl font-semibold">{member.displayName}</h1>
          <p className="text-muted-foreground text-sm">
            {member.email} · joined {formatDateTime(member.createdAt)}
          </p>
        </div>
        <div className="text-right">
          <p className="text-muted-foreground text-sm">Balance</p>
          <p
            className="text-3xl font-semibold tabular-nums"
            data-testid="balance"
          >
            {formatPoints(wallet.data.balance)} points
          </p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Purchase</CardTitle>
            <CardDescription>1 point per whole euro.</CardDescription>
          </CardHeader>
          <CardContent>
            <PurchaseForm memberId={id} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Redeem</CardTitle>
            <CardDescription>Spends points on a reward.</CardDescription>
          </CardHeader>
          <CardContent>
            {/* A new key on every render: retries of one submit share it, the next redeem gets a new one. */}
            <RedeemForm memberId={id} idempotencyKey={randomUUID()} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Check-in</CardTitle>
            <CardDescription>Logs a visit. No points.</CardDescription>
          </CardHeader>
          <CardContent>
            <CheckInForm memberId={id} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Ledger</CardTitle>
          <CardDescription>
            Every points movement, newest first (PostgreSQL).
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <LedgerTable entries={ledger.data.items} />
          <div className="flex gap-2">
            {cursor && (
              <Button asChild variant="outline" size="sm">
                <Link href={`/members/${id}`}>Newest</Link>
              </Button>
            )}
            {ledger.data.nextCursor && (
              <Button asChild variant="outline" size="sm">
                <Link href={`/members/${id}?cursor=${ledger.data.nextCursor}`}>
                  Older
                </Link>
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Activity</CardTitle>
          <CardDescription>The 10 latest events (MongoDB).</CardDescription>
        </CardHeader>
        <CardContent>
          <ActivityFeed events={activity.data} />
        </CardContent>
      </Card>
    </div>
  );
}
