import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import type { TransactionStatus } from '../types/wallet';
import { STATUS_DISPLAY } from '../lib/format';

export function StatusText({ status }: { status: TransactionStatus }) {
  const meta = STATUS_DISPLAY[status];
  const Icon =
    status === 'COMPLETED'
      ? CheckCircle2
      : status === 'PENDING'
        ? Clock3
        : status === 'REFUNDED'
          ? RotateCcw
          : XCircle;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${meta.colorClass}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {meta.label}
    </span>
  );
}

export function AnomalyNote({ flags }: { flags: string[] }) {
  if (flags.length === 0) return null;
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 whitespace-nowrap">
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {flags.length} {flags.length === 1 ? 'anomaly' : 'anomalies'}
    </span>
  );
}
