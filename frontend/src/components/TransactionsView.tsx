import { Fragment, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw, Search } from 'lucide-react';
import type { UserWallet, WalletTransaction } from '../types/wallet';
import { BUG_FLAG_LABELS, formatDateTime, formatINR } from '../lib/format';
import { AnomalyNote, StatusText } from './StatusText';

interface TransactionsViewProps {
  user: UserWallet;
  transactions: WalletTransaction[];
  allTransactions: WalletTransaction[];
  onRefund: (txId: number) => Promise<void>;
}

type FilterType = 'all' | 'TRANSFER' | 'DEPOSIT' | 'REFUND' | 'ANOMALIES';

export function TransactionsView({
  user,
  transactions,
  allTransactions,
  onRefund,
}: TransactionsViewProps) {
  const [scope, setScope] = useState<'mine' | 'all'>('mine');
  const [filter, setFilter] = useState<FilterType>('all');
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [refundingId, setRefundingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);

  const sourceList = scope === 'all' ? allTransactions : transactions;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sourceList.filter((tx) => {
      if (filter === 'ANOMALIES' && tx.bug_flags.length === 0) return false;
      if (filter !== 'all' && filter !== 'ANOMALIES' && tx.tx_type !== filter) return false;
      if (!q) return true;
      return (
        tx.tx_ref.toLowerCase().includes(q) ||
        (tx.request_id ?? '').toLowerCase().includes(q) ||
        (tx.sender_name ?? '').toLowerCase().includes(q) ||
        (tx.receiver_name ?? '').toLowerCase().includes(q) ||
        tx.note.toLowerCase().includes(q)
      );
    });
  }, [sourceList, filter, query]);

  async function handleRefundClick(tx: WalletTransaction) {
    setFeedback(null);
    setRefundingId(tx.id);
    try {
      await onRefund(tx.id);
      setFeedback({
        kind: 'info',
        text:
          tx.refund_count > 0
            ? `Bug 5 triggered: ${tx.tx_ref} was refunded again (attempt #${tx.refund_count + 1}), crediting the sender twice.`
            : `Refund processed for ${tx.tx_ref}. Click Refund again to test duplicate refund processing (Bug 5).`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Refund failed.',
      });
    } finally {
      setRefundingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            Transaction History
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Filter ledger entries, inspect request IDs, and test duplicate refund behavior.
          </p>
        </div>

        <div className="inline-flex p-1 bg-slate-200/70 rounded-lg self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setScope('mine')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
              scope === 'mine'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            My Wallet
          </button>
          <button
            type="button"
            onClick={() => setScope('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
              scope === 'all'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Wallets
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.kind === 'error' ? 'alert' : 'status'}
          className={`p-3.5 rounded-xl border text-sm ${
            feedback.kind === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-blue-50 border-blue-200 text-blue-900'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search
              className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search reference, request ID, or name..."
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                ['all', 'All'],
                ['TRANSFER', 'Transfers'],
                ['DEPOSIT', 'Deposits'],
                ['REFUND', 'Refunds'],
                ['ANOMALIES', 'Anomalies'],
              ] as Array<[FilterType, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                  filter === id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-1.5">
            <p className="text-sm font-medium text-slate-800">No matching transactions</p>
            <p className="text-xs text-slate-500">
              Try clearing your search or trigger a transfer in Send Money or Debug Lab.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3 text-left text-xs font-medium text-slate-500">
                    Reference
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-500">
                    Parties
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-500">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 hidden md:table-cell">
                    Timestamp
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-slate-500">
                    Amount
                  </th>
                  <th className="px-5 py-3 text-right text-xs font-medium text-slate-500">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((tx) => {
                  const isExpanded = expandedId === tx.id;
                  const canRefund =
                    tx.tx_type === 'TRANSFER' &&
                    (tx.sender_user_id === user.id || tx.receiver_user_id === user.id);
                  return (
                    <Fragment key={tx.id}>
                      <tr className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-5 py-3">
                          <button
                            type="button"
                            onClick={() => setExpandedId(isExpanded ? null : tx.id)}
                            className="inline-flex items-center gap-1.5 text-left font-mono text-xs font-medium text-slate-900 hover:text-blue-700"
                          >
                            {isExpanded ? (
                              <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                            )}
                            {tx.tx_ref}
                          </button>
                          <p className="pl-5 text-[11px] text-slate-500">{tx.tx_type}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          {tx.tx_type === 'DEPOSIT' ? (
                            <span>Simulated Bank → {tx.receiver_name}</span>
                          ) : (
                            <span>
                              {tx.sender_name || 'Sender'} → {tx.receiver_name || 'Receiver'}
                            </span>
                          )}
                          <p className="text-[11px] text-slate-500 truncate max-w-[200px]">
                            {tx.note}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col gap-0.5">
                            <StatusText status={tx.status} />
                            <AnomalyNote flags={tx.bug_flags} />
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap hidden md:table-cell">
                          {formatDateTime(tx.created_at)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                          {formatINR(tx.amount)}
                        </td>
                        <td className="px-5 py-3 text-right whitespace-nowrap">
                          {canRefund ? (
                            <button
                              type="button"
                              disabled={refundingId === tx.id}
                              onClick={() => handleRefundClick(tx)}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
                              {tx.refund_count > 0
                                ? `Refund again (${tx.refund_count})`
                                : 'Refund'}
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-slate-50/70">
                          <td colSpan={6} className="px-6 py-4 text-xs text-slate-600">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                              <div>
                                <p className="text-slate-400">Request ID</p>
                                <p className="mt-0.5 font-mono text-slate-900 break-all">
                                  {tx.request_id || '—'}
                                </p>
                              </div>
                              <div>
                                <p className="text-slate-400">Actual wallet effect</p>
                                <p className="mt-0.5 font-mono text-slate-900">
                                  {tx.actual_effect}
                                </p>
                              </div>
                              <div>
                                <p className="text-slate-400">Refund count</p>
                                <p className="mt-0.5 font-mono text-slate-900">{tx.refund_count}</p>
                              </div>
                              <div>
                                <p className="text-slate-400">Triggered anomalies</p>
                                <p className="mt-0.5 text-slate-900">
                                  {tx.bug_flags.length > 0
                                    ? tx.bug_flags.map((f) => BUG_FLAG_LABELS[f]).join(', ')
                                    : 'None detected'}
                                </p>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
