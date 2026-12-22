import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Bug,
  PlusCircle,
  Send,
} from 'lucide-react';
import type {
  AppRoute,
  DebugSnapshot,
  UserWallet,
  WalletSummary,
  WalletTransaction,
} from '../types/wallet';
import { formatDateTime, formatINR } from '../lib/format';
import { AnomalyNote, StatusText } from './StatusText';

interface DashboardViewProps {
  user: UserWallet;
  summary: WalletSummary;
  transactions: WalletTransaction[];
  snapshot: DebugSnapshot | null;
  onNavigate: (route: AppRoute) => void;
}

export function DashboardView({
  user,
  summary,
  transactions,
  snapshot,
  onNavigate,
}: DashboardViewProps) {
  const recent = transactions.slice(0, 6);
  const activeBugCount = snapshot
    ? [
        snapshot.config.bug_duplicate_retry,
        snapshot.config.bug_wrong_status,
        snapshot.config.bug_debit_only,
        snapshot.config.bug_race_condition,
        snapshot.config.bug_duplicate_refund,
      ].filter(Boolean).length
    : 0;
  const hasMismatch = snapshot ? Math.abs(snapshot.delta) > 0.001 : false;

  return (
    <div className="space-y-6">
      {/* Greeting row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            Welcome back, {user.full_name}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Wallet {user.wallet_number} · Simulated INR · {activeBugCount} of 5 debug bugs active
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('add-money')}
            className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-800 inline-flex items-center gap-2 whitespace-nowrap transition-colors"
          >
            <PlusCircle className="h-4 w-4 text-blue-700 shrink-0" aria-hidden="true" />
            Add Money
          </button>
          <button
            type="button"
            onClick={() => onNavigate('debug-lab')}
            className="px-4 py-2 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-sm font-medium text-blue-800 inline-flex items-center gap-2 whitespace-nowrap transition-colors"
          >
            <Bug className="h-4 w-4 shrink-0" aria-hidden="true" />
            Open Debug Lab
          </button>
        </div>
      </div>

      {/* Primary Balance Anchor + 3-stat strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-[#0F2A56] text-white rounded-xl p-6 flex flex-col justify-between min-h-[176px]">
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm font-medium text-blue-100">Available Balance</span>
            <span className="text-xs font-mono text-blue-200">{user.currency}</span>
          </div>
          <div className="my-4">
            <p className="text-3xl sm:text-4xl font-semibold font-mono tabular-nums tracking-tight">
              {formatINR(user.balance)}
            </p>
          </div>
          <div className="flex items-center justify-between text-xs text-blue-100/85 pt-3 border-t border-white/15">
            <span>{user.email}</span>
            <button
              type="button"
              onClick={() => onNavigate('send-money')}
              className="font-medium text-white hover:underline whitespace-nowrap"
            >
              Transfer funds
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
            <div className="pt-2 sm:pt-0">
              <p className="text-xs font-medium text-slate-500">Total inflow</p>
              <p className="mt-2 text-xl font-semibold font-mono tabular-nums text-slate-900">
                {formatINR(summary.inflow)}
              </p>
              <p className="mt-1 text-xs text-slate-500">Deposits, credits & refunds</p>
            </div>
            <div className="pt-4 sm:pt-0 sm:pl-6">
              <p className="text-xs font-medium text-slate-500">Total sent</p>
              <p className="mt-2 text-xl font-semibold font-mono tabular-nums text-slate-900">
                {formatINR(summary.outflow)}
              </p>
              <p className="mt-1 text-xs text-slate-500">Outgoing transfers</p>
            </div>
            <div className="pt-4 sm:pt-0 sm:pl-6">
              <p className="text-xs font-medium text-slate-500">Transactions</p>
              <p className="mt-2 text-xl font-semibold font-mono tabular-nums text-slate-900">
                {summary.transaction_count}
              </p>
              <p className="mt-1 text-xs text-slate-500">Ledger entries</p>
            </div>
          </div>

          {snapshot && (
            <div className="mt-6 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600">
                <span>
                  System total:{' '}
                  <strong className="font-mono tabular-nums text-slate-900">
                    {formatINR(snapshot.actual_total)}
                  </strong>
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span>
                  Expected:{' '}
                  <strong className="font-mono tabular-nums text-slate-900">
                    {formatINR(snapshot.expected_total)}
                  </strong>
                </span>
              </div>
              {hasMismatch ? (
                <span className="inline-flex items-center gap-1.5 font-medium text-red-700 whitespace-nowrap">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Discrepancy {formatINR(snapshot.delta)}
                </span>
              ) : (
                <span className="font-medium text-emerald-700 whitespace-nowrap">
                  Balances conserved
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Main Split: Recent Ledger + Demo Wallets */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
            <h3 className="text-base font-semibold text-slate-900">Recent transactions</h3>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
            >
              View all
            </button>
          </div>

          {recent.length === 0 ? (
            <div className="px-6 py-12 text-center space-y-3">
              <p className="text-sm font-medium text-slate-800">No transactions yet</p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Send simulated money to Rahul or run the ₹2,000 retry test scenario inside the Debug Lab.
              </p>
              <div className="pt-2 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('send-money')}
                  className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  Send Money
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('debug-lab')}
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium whitespace-nowrap"
                >
                  Run ₹2,000 Retry Test
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50/80 border-b border-slate-100">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-slate-500">
                      Counterparty
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500">
                      Status
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 hidden sm:table-cell">
                      Date
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-slate-500">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recent.map((tx) => {
                    const isOutgoing =
                      tx.sender_user_id === user.id && tx.tx_type !== 'REFUND';
                    const counterparty =
                      tx.tx_type === 'DEPOSIT'
                        ? 'Simulated Bank Top-up'
                        : isOutgoing
                          ? tx.receiver_name || tx.receiver_email || 'Recipient'
                          : tx.sender_name || tx.sender_email || 'Sender';
                    return (
                      <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-6 py-3.5">
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                                isOutgoing
                                  ? 'bg-slate-100 text-slate-700'
                                  : 'bg-blue-50 text-blue-700'
                              }`}
                            >
                              {isOutgoing ? (
                                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                              ) : (
                                <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <p className="font-medium text-slate-900 truncate">
                                {counterparty}
                              </p>
                              <p className="text-xs text-slate-500 font-mono truncate">
                                {tx.tx_ref}
                                {tx.tx_type === 'REFUND' ? ' · Refund' : ''}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-col gap-0.5">
                            <StatusText status={tx.status} />
                            <AnomalyNote flags={tx.bug_flags} />
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap hidden sm:table-cell">
                          {formatDateTime(tx.created_at)}
                        </td>
                        <td
                          className={`px-6 py-3.5 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                            isOutgoing ? 'text-slate-900' : 'text-emerald-700'
                          }`}
                        >
                          {isOutgoing ? '−' : '+'}
                          {formatINR(tx.amount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Demo Account Directory */}
        <section className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Wallet balances</h3>
            <p className="mt-1 text-xs text-slate-500">
              Live snapshot across local demo accounts.
            </p>
          </div>

          <div className="divide-y divide-slate-100">
            {(snapshot?.wallets ?? []).map((w) => (
              <div key={w.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">
                    {w.full_name}
                    {w.id === user.id ? (
                      <span className="ml-1.5 text-xs font-normal text-blue-700">(you)</span>
                    ) : null}
                  </p>
                  <p className="text-xs text-slate-500 font-mono truncate">{w.wallet_number}</p>
                </div>
                <span className="text-sm font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                  {formatINR(w.balance)}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <p className="text-xs font-medium text-slate-700">Quick test scenario</p>
            <p className="text-xs text-slate-500 leading-relaxed">
              Transfer ₹2,000 from Umesh to Rahul, then retry the same request ID to inspect duplicate debiting.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('debug-lab')}
              className="w-full py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition-colors whitespace-nowrap"
            >
              Launch ₹2,000 Retry Scenario
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
