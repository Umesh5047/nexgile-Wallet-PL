import type { BugFlag, TransactionStatus } from '../types/wallet';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatINR(amount: number): string {
  return inrFormatter.format(amount);
}

export function formatCompactINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(d);
}

export function formatTimeShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(d);
}

export function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'W';
}

export function generateRequestId(prefix = 'REQ'): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  const stamp = Date.now().toString(36).slice(-4).toUpperCase();
  return `${prefix}-${stamp}-${rand}`;
}

export const BUG_FLAG_LABELS: Record<BugFlag, string> = {
  DUPLICATE_RETRY: 'Duplicate retry',
  WRONG_STATUS: 'Wrong status',
  DEBIT_WITHOUT_CREDIT: 'Debit without credit',
  RACE_CONDITION: 'Race condition',
  DUPLICATE_REFUND: 'Duplicate refund',
};

export const STATUS_DISPLAY: Record<
  TransactionStatus,
  { label: string; colorClass: string }
> = {
  COMPLETED: { label: 'Completed', colorClass: 'text-emerald-700' },
  PENDING: { label: 'Pending', colorClass: 'text-amber-700' },
  FAILED: { label: 'Failed', colorClass: 'text-red-700' },
  REFUNDED: { label: 'Refunded', colorClass: 'text-blue-700' },
};

export const BUG_CATALOG: Array<{
  key: keyof Pick<
    import('../types/wallet').DebugConfig,
    | 'bug_duplicate_retry'
    | 'bug_wrong_status'
    | 'bug_debit_only'
    | 'bug_race_condition'
    | 'bug_duplicate_refund'
  >;
  number: string;
  title: string;
  shortDesc: string;
  rootCause: string;
  whereInBackend: string;
}> = [
  {
    key: 'bug_duplicate_retry',
    number: 'Bug 1',
    title: 'Duplicate transfer on retry',
    shortDesc:
      'Resending the same request_id executes a second debit and credit instead of returning the original result.',
    rootCause: 'No UNIQUE constraint on transactions.request_id and no idempotency lookup before debiting.',
    whereInBackend: 'backend/schema.sql · backend/app.py (send_money)',
  },
  {
    key: 'bug_wrong_status',
    number: 'Bug 2',
    title: 'Incorrect transaction status',
    shortDesc:
      'A transfer that actually moves money is recorded as FAILED (or a debit-only failure is marked COMPLETED).',
    rootCause: 'Status string is assigned incorrectly instead of deriving from the committed ledger outcome.',
    whereInBackend: 'backend/app.py (send_money)',
  },
  {
    key: 'bug_debit_only',
    number: 'Bug 3',
    title: 'Sender debited without crediting receiver',
    shortDesc:
      'Sender balance decreases and commits immediately, then execution stops before the receiver wallet is credited.',
    rootCause: 'Separate COMMIT after debit violates SQLite transaction atomicity with no rollback.',
    whereInBackend: 'backend/app.py (send_money)',
  },
  {
    key: 'bug_race_condition',
    number: 'Bug 4',
    title: 'Concurrent transfer race condition',
    shortDesc:
      'Overlapping transfers read a stale wallet balance, pause briefly, and overwrite it, causing lost updates.',
    rootCause: 'Read-modify-write in application memory instead of an atomic conditional SQL update or row lock.',
    whereInBackend: 'backend/app.py (send_money)',
  },
  {
    key: 'bug_duplicate_refund',
    number: 'Bug 5',
    title: 'Duplicate refund processing',
    shortDesc:
      'Refunding the same transfer more than once credits the sender again without deducting the receiver.',
    rootCause: 'Missing guard on refund_count / refunded state prior to crediting the sender wallet.',
    whereInBackend: 'backend/app.py (refund_transaction)',
  },
];
