import type { Metadata } from 'next';
import Link from 'next/link';
import { CreateMemberForm } from '@/components/member-forms';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { api } from '@/lib/api';
import { formatDate, formatPoints } from '@/lib/format';

export const metadata: Metadata = { title: 'Members' };

export default async function MembersPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; cursor?: string }>;
}) {
  const { search, cursor } = await searchParams;
  const { data, error } = await api.GET('/api/members', {
    params: { query: { search: search || undefined, cursor, limit: 20 } },
  });

  if (error || !data) throw new Error('Could not load members');

  const nextPage = new URLSearchParams({
    ...(search && { search }),
    ...(data.nextCursor && { cursor: data.nextCursor }),
  });

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle>New member</CardTitle>
          <CardDescription>
            Creates the member and an empty wallet.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CreateMemberForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Members</CardTitle>
          <CardDescription>
            Newest first. Search by name or email.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {/* A plain GET form: the search is in the URL, so it survives a reload and can be shared. */}
          <form className="flex gap-2" action="/members">
            <Input
              name="search"
              type="search"
              placeholder="Name or email"
              defaultValue={search}
              aria-label="Search members"
            />
            <Button type="submit" variant="outline">
              Search
            </Button>
          </form>

          {data.items.length === 0 ? (
            <p className="text-muted-foreground text-sm">No members found.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead className="text-right">Balance</TableHead>
                  <TableHead>Joined</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell>
                      <Link
                        href={`/members/${member.id}`}
                        className="font-medium underline-offset-4 hover:underline"
                      >
                        {member.displayName}
                      </Link>
                    </TableCell>
                    <TableCell>{member.email}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatPoints(member.balance)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {formatDate(member.createdAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          <div className="flex gap-2">
            {cursor && (
              <Button asChild variant="outline" size="sm">
                <Link
                  href={
                    search
                      ? `/members?search=${encodeURIComponent(search)}`
                      : '/members'
                  }
                >
                  First page
                </Link>
              </Button>
            )}
            {data.nextCursor && (
              <Button asChild variant="outline" size="sm">
                <Link href={`/members?${nextPage}`}>Next page</Link>
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
