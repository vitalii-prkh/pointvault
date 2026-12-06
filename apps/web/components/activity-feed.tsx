import type { Schemas } from '@pointvault/shared';
import { Badge } from '@/components/ui/badge';
import { formatDateTime, formatMoney } from '@/lib/format';

type ActivityEvent = Schemas['ActivityEventResponseDto'];

/**
 * The payload is schemaless in MongoDB, so every field is read defensively.
 */
function describe(event: ActivityEvent): string {
  const { payload } = event;

  if (event.type === 'purchase') {
    const amount =
      typeof payload.amountMinor === 'number' &&
      typeof payload.currency === 'string'
        ? formatMoney(payload.amountMinor, payload.currency)
        : 'unknown amount';
    const bonus = event.bonusPoints ? `, +${event.bonusPoints} points` : '';

    return `Order ${String(payload.orderId)}: ${amount}${bonus}`;
  }

  return typeof payload.locationId === 'string'
    ? `At ${payload.locationId}`
    : 'No location';
}

export function ActivityFeed({ events }: { events: ActivityEvent[] }) {
  if (events.length === 0) {
    return <p className="text-muted-foreground text-sm">No activity yet.</p>;
  }

  return (
    <ul className="divide-y">
      {events.map((event) => (
        <li key={event.eventId} className="flex items-start gap-3 py-2.5">
          <Badge variant="outline" className="mt-0.5 w-20 justify-center">
            {event.type === 'purchase' ? 'Purchase' : 'Check-in'}
          </Badge>
          <div className="min-w-0 text-sm">
            <p className="truncate">{describe(event)}</p>
            <p className="text-muted-foreground text-xs">
              {formatDateTime(event.receivedAt)}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
