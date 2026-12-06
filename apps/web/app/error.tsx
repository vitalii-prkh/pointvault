'use client';

import { Button } from '@/components/ui/button';

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="grid justify-items-start gap-3">
      <h1 className="text-xl font-semibold">Something went wrong</h1>
      <p className="text-muted-foreground">
        The API could not be reached, or it returned an error. Try again in a
        moment.
      </p>
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
