import { useState, type FormEvent } from 'react';
import { CheckCircle2, PlusCircle } from 'lucide-react';
import type { UserWallet, WalletTransaction } from '../types/wallet';
import { formatDateTime, formatINR } from '../lib/format';

interface AddMoneyViewProps {
  user: UserWallet;
  transactions: WalletTransaction[];
  onAddMoney: (amount: number, note: string) => Promise<WalletTransaction>;
}

const PRESETS = [500, 1000, 2000, 5000, 10000];

export function AddMoneyView({ user, transactions, onAddMoney }: AddMoneyViewProps) {
  const [amount, setAmount] = useState('1000');
  const [note, setNote] = useState('Simulated bank top-up');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const deposits = transactions.filter((t) => t.tx_type === 'DEPOSIT');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const parsed = Number(amount);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError('Enter a valid positive amount.');
      return;
    }
    setLoading(true);
    try {
      const tx = await onAddMoney(parsed, note);
      setSuccess(`Added ${formatINR(tx.amount)} to ${user.full_name}'s wallet (${tx.tx_ref}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add funds.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Add Money</h2>
        <p className="mt-1 text-sm text-slate-500">
          Credit simulated INR to your wallet. No external payment gateway or bank card is used.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          <div className="pb-4 border-b border-slate-100 flex items-center justify-between">
            <span className="text-sm text-slate-500">Current wallet balance</span>
            <span className="text-lg font-mono font-semibold tabular-nums text-slate-900">
              {formatINR(user.balance)}
            </span>
          </div>

          <div className="space-y-2">
            <label htmlFor="deposit-amount" className="block text-sm font-medium text-slate-700">
              Deposit amount (INR)
            </label>
            <input
              id="deposit-amount"
              type="number"
              step="0.01"
              min="1"
              max="1000000"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border border-slate-300 text-base font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            <div className="flex flex-wrap gap-2 pt-1">
              {PRESETS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAmount(String(val))}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono tabular-nums border transition-colors whitespace-nowrap ${
                    Number(amount) === val
                      ? 'border-blue-600 bg-blue-50 text-blue-800 font-medium'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  +₹{val.toLocaleString('en-IN')}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="deposit-note" className="block text-sm font-medium text-slate-700">
              Reference note
            </label>
            <input
              id="deposit-note"
              type="text"
              maxLength={140}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Simulated bank top-up"
              className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          {error && (
            <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}

          {success && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{success}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-10 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <PlusCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {loading ? 'Adding funds...' : `Add ${formatINR(Number(amount) || 0)}`}
          </button>
        </form>

        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="text-base font-semibold text-slate-900">Recent simulated deposits</h3>
          </div>
          {deposits.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-slate-500">
              No simulated deposits recorded for {user.full_name} yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {deposits.slice(0, 8).map((dep) => (
                <div key={dep.id} className="px-6 py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{dep.note}</p>
                    <p className="text-xs text-slate-500 font-mono">
                      {dep.tx_ref} · {formatDateTime(dep.created_at)}
                    </p>
                  </div>
                  <span className="text-sm font-mono tabular-nums font-medium text-emerald-700 whitespace-nowrap">
                    +{formatINR(dep.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
