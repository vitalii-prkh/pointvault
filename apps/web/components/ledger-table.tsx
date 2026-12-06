import type { Schemas } from '@pointvault/shared';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatDateTime, formatPoints, formatSignedPoints } from '@/lib/format';

export function LedgerTable({
  entries,
}: {
  entries: Schemas['LedgerHistoryItemDto'][];
}) {
  if (entries.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">No points moved yet.</p>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>When</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>Description</TableHead>
          <TableHead className="text-right">Points</TableHead>
          <TableHead className="text-right">Balance</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.map((entry) => (
          <TableRow key={entry.entryId}>
            <TableCell>{formatDateTime(entry.createdAt)}</TableCell>
            <TableCell>
              <Badge variant={entry.type === 'EARN' ? 'secondary' : 'outline'}>
                {entry.type === 'EARN' ? 'Earned' : 'Redeemed'}
              </Badge>
            </TableCell>
            <TableCell>{entry.description}</TableCell>
            <TableCell className="text-right tabular-nums">
              {formatSignedPoints(entry.type, entry.points)}
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {formatPoints(entry.balanceAfter)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
