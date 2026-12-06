import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="grid gap-3">
      <h1 className="text-xl font-semibold">Not found</h1>
      <p className="text-muted-foreground">
        There is no such member.{' '}
        <Link href="/members" className="underline">
          Back to members
        </Link>
      </p>
    </div>
  );
}
