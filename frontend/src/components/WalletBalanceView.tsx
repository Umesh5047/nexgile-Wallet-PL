import { AlertTriangle, CheckCircle2, PlusCircle, Send } from 'lucide-react';
import type { AppRoute, DebugSnapshot, UserWallet, WalletSummary } from '../types/wallet';
import { formatDateTime, formatINR } from '../lib/format';

interface WalletBalanceViewProps {
  user: UserWallet;
  summary: WalletSummary;
  snapshot: DebugSnapshot | null;
  onNavigate: (route: AppRoute) => void;
}

export function WalletBalanceView({
  user,
  summary,
  snapshot,
  onNavigate,
}: WalletBalanceViewProps) {
  const mismatch = snapshot ? Math.abs(snapshot.delta) > 0.001 : false;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Wallet Balance</h2>
        <p className="mt-1 text-sm text-slate-500">
          Inspect your simulated INR wallet balance and compare system totals for conservation bugs.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 bg-[#0F2A56] text-white rounded-xl p-6 sm:p-8 flex flex-col justify-between min-h-[210px]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs text-blue-200">Account Holder</p>
              <p className="text-base font-semibold text-white">{user.full_name}</p>
            </div>
            <span className="text-xs font-mono text-blue-200">SIMULATED INR</span>
          </div>

          <div className="my-6">
            <p className="text-xs text-blue-200">Current Ledger Balance</p>
            <p className="mt-1 text-4xl font-semibold font-mono tabular-nums tracking-tight">
              {formatINR(user.balance)}
            </p>
          </div>

          <div className="pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs text-blue-100">
            <span className="font-mono">{user.wallet_number}</span>
            <span>Opened {formatDateTime(user.created_at)}</span>
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Account summary</h3>
            <dl className="divide-y divide-slate-100 text-sm">
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-slate-500">Total inflow</dt>
                <dd className="font-mono tabular-nums font-medium text-emerald-700">
                  +{formatINR(summary.inflow)}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-slate-500">Total outgoing transfers</dt>
                <dd className="font-mono tabular-nums font-medium text-slate-900">
                  −{formatINR(summary.outflow)}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-slate-500">Total ledger entries</dt>
                <dd className="font-mono tabular-nums font-medium text-slate-900">
                  {summary.transaction_count}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-slate-500">Currency code</dt>
                <dd className="font-mono font-medium text-slate-900">{user.currency}</dd>
              </div>
            </dl>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('add-money')}
              className="flex-1 min-w-[140px] py-2.5 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-800 inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <PlusCircle className="h-4 w-4 text-blue-700" aria-hidden="true" />
              Add Money
            </button>
            <button
              type="button"
              onClick={() => onNavigate('send-money')}
              className="flex-1 min-w-[140px] py-2.5 px-4 rounded-lg bg-blue-700 hover:bg-blue-800 text-sm font-medium text-white inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              Send Money
            </button>
          </div>
        </div>
      </div>

      {snapshot && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Money conservation ledger check
              </h3>
              <p className="text-xs text-slate-500">
                Expected total across all wallets should equal initial demo funds plus deposits.
              </p>
            </div>
            {mismatch ? (
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-red-700 whitespace-nowrap">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                Mismatch: {formatINR(snapshot.delta)}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 whitespace-nowrap">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                Balanced ({formatINR(snapshot.actual_total)})
              </span>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-100">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500">Account</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-500">Wallet ID</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-500">Email</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {snapshot.wallets.map((w) => (
                  <tr key={w.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3 font-medium text-slate-900">{w.full_name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{w.wallet_number}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{w.email}</td>
                    <td className="px-6 py-3 text-right font-mono tabular-nums font-medium text-slate-900">
                      {formatINR(w.balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-50 border-t border-slate-200">
                <tr>
                  <td colSpan={3} className="px-6 py-3 text-xs font-medium text-slate-600">
                    Actual total vs Expected total ({formatINR(snapshot.expected_total)})
                  </td>
                  <td
                    className={`px-6 py-3 text-right font-mono tabular-nums font-semibold ${
                      mismatch ? 'text-red-700' : 'text-emerald-700'
                    }`}
                  >
                    {formatINR(snapshot.actual_total)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
