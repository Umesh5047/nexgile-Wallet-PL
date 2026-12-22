import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Repeat2,
  Send,
  Zap,
} from 'lucide-react';
import type {
  DebugConfig,
  DemoUserSummary,
  TransferPayload,
  TransferResult,
  UserWallet,
} from '../types/wallet';
import { BUG_FLAG_LABELS, formatINR, generateRequestId } from '../lib/format';

interface SendMoneyViewProps {
  user: UserWallet;
  demoUsers: DemoUserSummary[];
  debugConfig: DebugConfig | null;
  onSendMoney: (payload: TransferPayload) => Promise<TransferResult>;
  onSendConcurrent: (payload: TransferPayload, count: number) => Promise<TransferResult[]>;
}

export function SendMoneyView({
  user,
  demoUsers,
  debugConfig,
  onSendMoney,
  onSendConcurrent,
}: SendMoneyViewProps) {
  const recipients = demoUsers.filter(
    (u) => u.email.toLowerCase() !== user.email.toLowerCase(),
  );

  const [receiverEmail, setReceiverEmail] = useState(
    recipients[0]?.email || 'rahul@wallet.local',
  );
  const [amount, setAmount] = useState('2000');
  const [note, setNote] = useState('Phase 1 transfer test');
  const [requestId, setRequestId] = useState(() => generateRequestId('TXN'));
  const [simulateBug, setSimulateBug] = useState<TransferPayload['simulate_bug']>('');
  const [lastPayload, setLastPayload] = useState<TransferPayload | null>(null);
  const [lastResult, setLastResult] = useState<TransferResult | null>(null);
  const [concurrentSummary, setConcurrentSummary] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const valid = recipients.some((r) => r.email === receiverEmail);
    if (!valid && recipients[0]) {
      setReceiverEmail(recipients[0].email);
    }
  }, [user.email, demoUsers.length]);

  async function executeTransfer(payload: TransferPayload) {
    setError(null);
    setConcurrentSummary(null);
    setLoading(true);
    try {
      const res = await onSendMoney(payload);
      setLastPayload(payload);
      setLastResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transfer failed.');
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = Number(amount);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError('Enter a valid positive amount.');
      return;
    }
    executeTransfer({
      receiver_email: receiverEmail,
      amount: parsed,
      request_id: requestId.trim() || generateRequestId('TXN'),
      note,
      simulate_bug: simulateBug,
    });
  }

  async function handleRetryLast() {
    if (!lastPayload) return;
    await executeTransfer(lastPayload);
  }

  async function handleConcurrentBurst() {
    const parsed = Number(amount);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError('Enter a valid positive amount.');
      return;
    }
    setError(null);
    setLastResult(null);
    setConcurrentSummary(null);
    setLoading(true);
    try {
      const results = await onSendConcurrent(
        {
          receiver_email: receiverEmail,
          amount: parsed,
          request_id: generateRequestId('RACE'),
          note: `${note || 'Transfer'} (concurrent burst)`,
          simulate_bug: 'race_condition',
        },
        3,
      );
      setConcurrentSummary(
        `Fired 3 overlapping ${formatINR(parsed)} transfers (${results.length} ledger rows written). Open Debug Lab or Wallet Balance to inspect lost-update balance drift.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Concurrent burst failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Send Money</h2>
        <p className="mt-1 text-sm text-slate-500">
          Transfer simulated INR between wallets. Reuse the same request ID to reproduce duplicate transfers.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          <div className="pb-4 border-b border-slate-100 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs text-slate-500">Sending from</p>
              <p className="text-sm font-semibold text-slate-900">
                {user.full_name} ({user.wallet_number})
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">Available</p>
              <p className="text-base font-mono font-semibold tabular-nums text-slate-900">
                {formatINR(user.balance)}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="recipient-select" className="block text-sm font-medium text-slate-700">
              Recipient
            </label>
            <select
              id="recipient-select"
              value={receiverEmail}
              onChange={(e) => setReceiverEmail(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {recipients.map((r) => (
                <option key={r.id} value={r.email}>
                  {r.full_name} — {r.email} ({r.wallet_number})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="transfer-amount" className="block text-sm font-medium text-slate-700">
                Amount (INR)
              </label>
              <input
                id="transfer-amount"
                type="number"
                step="0.01"
                min="1"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="transfer-note" className="block text-sm font-medium text-slate-700">
                Note
              </label>
              <input
                id="transfer-note"
                type="text"
                maxLength={140}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Rent, dinner, test..."
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="request-id" className="block text-sm font-medium text-slate-700">
                Request ID (idempotency key)
              </label>
              <button
                type="button"
                onClick={() => setRequestId(generateRequestId('TXN'))}
                className="text-xs font-medium text-blue-700 hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                New key
              </button>
            </div>
            <input
              id="request-id"
              type="text"
              value={requestId}
              onChange={(e) => setRequestId(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-slate-50 text-xs font-mono text-slate-800 focus:border-blue-600 focus:outline-none"
            />
            <p className="text-xs text-slate-500">
              Bug 1 keeps this key unguarded — sending again with the same key executes another transfer.
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="simulate-bug" className="block text-sm font-medium text-slate-700">
              Optional single-transfer fault injection
            </label>
            <select
              id="simulate-bug"
              value={simulateBug}
              onChange={(e) =>
                setSimulateBug(e.target.value as TransferPayload['simulate_bug'])
              }
              className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              <option value="">Use active Debug Lab settings</option>
              <option value="wrong_status">Bug 2 — Record wrong status (FAILED after transfer)</option>
              <option value="debit_only">Bug 3 — Debit sender without crediting receiver</option>
              <option value="race_condition">Bug 4 — Add async read-modify-write delay</option>
            </select>
          </div>

          {error && (
            <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="submit"
              disabled={loading || recipients.length === 0}
              className="flex-1 min-w-[160px] h-10 px-4 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
            >
              <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
              {loading ? 'Processing...' : `Send ${formatINR(Number(amount) || 0)}`}
            </button>

            <button
              type="button"
              disabled={loading || !lastPayload}
              onClick={handleRetryLast}
              className="h-10 px-4 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 disabled:opacity-50 text-amber-900 text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
            >
              <Repeat2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              Retry Last Request
            </button>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              Test Bug 4 by sending 3 overlapping transfers at the exact same moment.
            </p>
            <button
              type="button"
              disabled={loading || recipients.length === 0}
              onClick={handleConcurrentBurst}
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Zap className="h-3.5 w-3.5 text-amber-600 shrink-0" aria-hidden="true" />
              Fire 3 Concurrent Transfers
            </button>
          </div>
        </form>

        {/* Result Inspector */}
        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-900">Last transfer response</h3>

          {concurrentSummary && (
            <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-900 space-y-1">
              <p className="font-medium flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                Concurrent burst finished
              </p>
              <p className="text-xs leading-relaxed">{concurrentSummary}</p>
            </div>
          )}

          {!lastResult && !concurrentSummary && (
            <div className="py-8 text-center space-y-2">
              <p className="text-sm text-slate-600">No transfer submitted in this session yet.</p>
              <p className="text-xs text-slate-500">
                Submit a transfer to inspect its reference ID, stored status, request key, and any triggered bug flags.
              </p>
            </div>
          )}

          {lastResult && (
            <div className="space-y-4">
              {lastResult.triggered_bugs.length > 0 ? (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
                  <p className="font-semibold flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    Intentional bug triggered
                  </p>
                  <p>
                    {lastResult.triggered_bugs.map((f) => BUG_FLAG_LABELS[f]).join(' · ')}
                  </p>
                  {lastResult.warning && <p className="pt-1">{lastResult.warning}</p>}
                </div>
              ) : (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>First transfer attempt completed. Click &ldquo;Retry Last Request&rdquo; to reproduce Bug 1.</span>
                </div>
              )}

              <dl className="divide-y divide-slate-100 text-sm">
                <div className="py-2 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Reference</dt>
                  <dd className="font-mono text-xs text-slate-900">{lastResult.transaction.tx_ref}</dd>
                </div>
                <div className="py-2 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Request ID</dt>
                  <dd className="font-mono text-xs text-slate-900 truncate max-w-[200px]">
                    {lastResult.transaction.request_id}
                  </dd>
                </div>
                <div className="py-2 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Amount</dt>
                  <dd className="font-mono tabular-nums font-medium text-slate-900">
                    {formatINR(lastResult.transaction.amount)}
                  </dd>
                </div>
                <div className="py-2 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Recorded status</dt>
                  <dd className="font-mono text-xs font-semibold text-slate-900">
                    {lastResult.transaction.status}
                  </dd>
                </div>
                <div className="py-2 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Actual wallet effect</dt>
                  <dd className="font-mono text-xs text-slate-800">
                    {lastResult.transaction.actual_effect}
                  </dd>
                </div>
              </dl>
            </div>
          )}

          {debugConfig && (
            <div className="pt-4 border-t border-slate-100 text-xs text-slate-500 space-y-1">
              <p className="font-medium text-slate-700">Active global switches</p>
              <p>
                Duplicate retry: {debugConfig.bug_duplicate_retry ? 'On' : 'Off'} · Wrong status:{' '}
                {debugConfig.bug_wrong_status ? 'On' : 'Off'} · Debit only:{' '}
                {debugConfig.bug_debit_only ? 'On' : 'Off'} · Race:{' '}
                {debugConfig.bug_race_condition ? 'On' : 'Off'}
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
