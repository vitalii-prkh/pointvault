import { CircleAlert, CircleCheck } from 'lucide-react';
import type { ActionState } from '@/app/members/actions';
import { Alert, AlertDescription } from '@/components/ui/alert';

/**
 * The result of a Server Action under its form. Errors use role="alert", so screen readers announce them.
 */
export function FormMessage({ state }: { state: ActionState }) {
  if (state.status === 'idle') return null;

  const isError = state.status === 'error';

  return (
    <Alert
      variant={isError ? 'destructive' : 'default'}
      role={isError ? 'alert' : 'status'}
    >
      {isError ? <CircleAlert /> : <CircleCheck />}
      <AlertDescription>{state.message}</AlertDescription>
    </Alert>
  );
}
