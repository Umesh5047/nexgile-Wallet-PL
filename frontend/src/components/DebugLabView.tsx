import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Play,
  RotateCcw,
} from 'lucide-react';
import type {
  BackendMode,
  DebugConfig,
  DebugSnapshot,
  TransferResult,
} from '../types/wallet';
import { BUG_CATALOG, formatINR, formatTimeShort } from '../lib/format';
import { BackendSourceViewer } from './BackendSourceViewer';

interface BugDemoOutcome {
  summary: string;
  detail: string;
  umeshAfter: number;
  rahulAfter: number;
}

interface DebugLabViewProps {
  mode: BackendMode;
  snapshot: DebugSnapshot | null;
  onToggleBug: (key: keyof Omit<DebugConfig, 'expected_total_paise'>, value: boolean) => Promise<void>;
  onRunRetryScenario: () => Promise<{
    requestId: string;
    first: TransferResult;
    second: TransferResult;
    umeshAfter: number;
    rahulAfter: number;
  }>;
  onRunBugDemo: (
    bugKey: keyof Omit<DebugConfig, 'expected_total_paise'>,
  ) => Promise<BugDemoOutcome>;
  onResetDemo: () => Promise<void>;
}

interface ScenarioRunLog {
  timestamp: string;
  requestId: string;
  firstRef: string;
  secondRef: string;
  umeshAfter: number;
  rahulAfter: number;
  secondTriggered: string[];
}

export function DebugLabView({
  mode,
  snapshot,
  onToggleBug,
  onRunRetryScenario,
  onRunBugDemo,
  onResetDemo,
}: DebugLabViewProps) {
  const [running, setRunning] = useState(false);
  const [runningBugKey, setRunningBugKey] = useState<string | null>(null);
  const [bugResults, setBugResults] = useState<Record<string, BugDemoOutcome>>({});
  const [resetting, setResetting] = useState(false);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [runLog, setRunLog] = useState<ScenarioRunLog | null>(null);

  const mismatch = snapshot ? Math.abs(snapshot.delta) > 0.001 : false;

  async function handleRunScenario() {
    setError(null);
    setRunning(true);
    try {
      const outcome = await onRunRetryScenario();
      setRunLog({
        timestamp: new Date().toISOString(),
        requestId: outcome.requestId,
        firstRef: outcome.first.transaction.tx_ref,
        secondRef: outcome.second.transaction.tx_ref,
        umeshAfter: outcome.umeshAfter,
        rahulAfter: outcome.rahulAfter,
        secondTriggered: outcome.second.triggered_bugs,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Scenario failed.');
    } finally {
      setRunning(false);
    }
  }

  async function handleRunSingleBug(
    key: keyof Omit<DebugConfig, 'expected_total_paise'>,
  ) {
    setRunningBugKey(key);
    setError(null);
    try {
      const outcome = await onRunBugDemo(key);
      setBugResults((prev) => ({ ...prev, [key]: outcome }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run bug scenario.');
    } finally {
      setRunningBugKey(null);
    }
  }

  async function handleReset() {
    setError(null);
    setResetting(true);
    try {
      await onResetDemo();
      setRunLog(null);
      setBugResults({});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed.');
    } finally {
      setResetting(false);
    }
  }

  async function handleToggle(
    key: keyof Omit<DebugConfig, 'expected_total_paise'>,
    nextValue: boolean,
  ) {
    setSavingKey(key);
    setError(null);
    try {
      await onToggleBug(key, nextValue);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update setting.');
    } finally {
      setSavingKey(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Debug Lab</h2>
          <p className="mt-1 text-sm text-slate-500">
            Reproduce all five intentional money-transfer bugs inside this isolated{' '}
            {mode === 'local' ? 'Local Storage' : 'Python Flask + SQLite'} sandbox.
          </p>
        </div>

        <button
          type="button"
          disabled={resetting || running}
          onClick={handleReset}
          className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-sm font-medium text-slate-700 inline-flex items-center gap-2 whitespace-nowrap self-start sm:self-auto"
        >
          <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
          {resetting ? 'Resetting...' : 'Reset Demo Wallets'}
        </button>
      </div>

      {error && (
        <div role="alert" className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Featured Test Scenario: Umesh -> Rahul ₹2,000 Retry */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div className="space-y-1 max-w-2xl">
            <h3 className="text-lg font-semibold text-slate-900">
              Test scenario: Umesh sends ₹2,000 to Rahul, then retries
            </h3>
            <p className="text-sm text-slate-500 leading-relaxed">
              Resets demo balances (Umesh ₹10,000.00, Rahul ₹1,000.00), sends ₹2,000.00 using
              fixed request ID <code className="font-mono text-xs text-slate-800">RETRY-DEMO-2000</code>,
              and immediately retries that exact same request to expose Bug 1 (duplicate transfer).
            </p>
          </div>
          <button
            type="button"
            disabled={running}
            onClick={handleRunScenario}
            className="px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
            {running ? 'Running scenario...' : 'Run Retry Scenario'}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-2.5 pr-4 text-left">Account</th>
                <th className="py-2.5 px-4 text-right">Starting Balance</th>
                <th className="py-2.5 px-4 text-right">Expected (1 Transfer)</th>
                <th className="py-2.5 pl-4 text-right">Actual After Retry</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              <tr>
                <td className="py-3 pr-4 font-sans font-medium text-slate-900">Umesh (sender)</td>
                <td className="py-3 px-4 text-right text-slate-600">₹10,000.00</td>
                <td className="py-3 px-4 text-right text-emerald-700">₹8,000.00</td>
                <td className="py-3 pl-4 text-right font-semibold text-red-700">
                  {runLog ? formatINR(runLog.umeshAfter) : '—'}
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-sans font-medium text-slate-900">Rahul (receiver)</td>
                <td className="py-3 px-4 text-right text-slate-600">₹1,000.00</td>
                <td className="py-3 px-4 text-right text-emerald-700">₹3,000.00</td>
                <td className="py-3 pl-4 text-right font-semibold text-red-700">
                  {runLog ? formatINR(runLog.rahulAfter) : '—'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {runLog && (
          <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-1.5">
            <p className="font-semibold flex items-center gap-1.5 text-sm">
              <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" aria-hidden="true" />
              Duplicate transfer reproduced at {formatTimeShort(runLog.timestamp)}
            </p>
            <p className="leading-relaxed">
              Both <code className="font-mono">{runLog.firstRef}</code> and{' '}
              <code className="font-mono">{runLog.secondRef}</code> were executed for the same{' '}
              <code className="font-mono">request_id = {runLog.requestId}</code>. Umesh was debited{' '}
              <strong>₹4,000.00</strong> instead of ₹2,000.00, and Rahul received{' '}
              <strong>₹4,000.00</strong> instead of ₹2,000.00.
            </p>
          </div>
        )}
      </section>

      {/* Bug Switches + System Snapshot */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="text-base font-semibold text-slate-900">
              Intentional failure modes (local demo)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Toggle each defect to observe how it affects balances and the SQLite / Local Storage ledger.
            </p>
          </div>

          <div className="divide-y divide-slate-100">
            {BUG_CATALOG.map((bug) => {
              const enabled = Boolean(snapshot?.config[bug.key]);
              const result = bugResults[bug.key];
              const isRunningThis = runningBugKey === bug.key;
              return (
                <div key={bug.key} className="px-6 py-4 space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-xs font-mono font-medium text-blue-700">
                          {bug.number}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <h4 className="text-sm font-semibold text-slate-900">{bug.title}</h4>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{bug.shortDesc}</p>
                      <p className="text-[11px] text-slate-500">
                        Cause: {bug.rootCause}
                      </p>
                      <p className="text-[11px] font-mono text-slate-400">{bug.whereInBackend}</p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        disabled={Boolean(runningBugKey) || running || resetting}
                        onClick={() => handleRunSingleBug(bug.key)}
                        className="px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 disabled:opacity-50 text-xs font-medium text-blue-800 inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Play className="h-3 w-3 shrink-0" aria-hidden="true" />
                        {isRunningThis ? 'Running...' : 'Run'}
                      </button>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={enabled}
                        disabled={savingKey === bug.key}
                        onClick={() => handleToggle(bug.key, !enabled)}
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                          enabled ? 'bg-blue-700' : 'bg-slate-300'
                        }`}
                      >
                        <span className="sr-only">Toggle {bug.title}</span>
                        <span
                          className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                            enabled ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  {result && (
                    <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-1">
                      <p className="font-semibold flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                        {result.summary}
                      </p>
                      <p className="leading-relaxed">{result.detail}</p>
                      <p className="font-mono tabular-nums text-amber-900">
                        Umesh: {formatINR(result.umeshAfter)} · Rahul: {formatINR(result.rahulAfter)}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <div className="lg:col-span-5 space-y-5">
          {/* Conservation & Duplicate Requests */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Ledger integrity diagnostics</h3>

            {snapshot && (
              <>
                <div className="space-y-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Expected system funds</span>
                    <span className="font-mono tabular-nums font-medium text-slate-900">
                      {formatINR(snapshot.expected_total)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Actual sum of wallets</span>
                    <span className="font-mono tabular-nums font-medium text-slate-900">
                      {formatINR(snapshot.actual_total)}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-slate-700 font-medium">Difference</span>
                    {mismatch ? (
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums font-semibold text-red-700">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {formatINR(snapshot.delta)}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ₹0.00
                      </span>
                    )}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 space-y-2">
                  <p className="text-xs font-medium text-slate-700">
                    Duplicate request IDs detected ({snapshot.duplicate_requests.length})
                  </p>
                  {snapshot.duplicate_requests.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      None yet. Run the ₹2,000 retry scenario or resend a transfer with the same request ID.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100 text-xs">
                      {snapshot.duplicate_requests.map((dup) => (
                        <li
                          key={dup.request_id}
                          className="py-2 flex items-center justify-between gap-2"
                        >
                          <span className="font-mono text-slate-800 truncate">
                            {dup.request_id}
                          </span>
                          <span className="font-mono tabular-nums text-red-700 whitespace-nowrap">
                            {dup.count}× · {formatINR(dup.total_amount)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            )}
          </section>

          {/* File Architecture Map */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h3 className="text-base font-semibold text-slate-900">Project file architecture</h3>
            <dl className="space-y-3 text-xs">
              <div>
                <dt className="font-semibold text-slate-800">Frontend (React + Local Storage)</dt>
                <dd className="mt-1 font-mono text-slate-500 leading-relaxed">
                  frontend/src/App.tsx, frontend/src/components/*, frontend/src/lib/localDemoEngine.ts, frontend/src/lib/walletApi.ts
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-800">Backend (Python Flask API)</dt>
                <dd className="mt-1 font-mono text-slate-500 leading-relaxed">
                  backend/app.py, backend/db.py, backend/requirements.txt, backend/.env.example
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-800">Database (SQLite SQL)</dt>
                <dd className="mt-1 font-mono text-slate-500 leading-relaxed">
                  backend/schema.sql, backend/seed.sql, backend/wallet.db (created on startup)
                </dd>
              </div>
            </dl>
            <div className="pt-3 border-t border-slate-100">
              <p className="text-[11px] font-medium text-slate-600 mb-1.5">Run Flask backend locally</p>
              <pre className="p-2.5 rounded-lg bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto leading-relaxed">
{`cd backend
pip install -r requirements.txt
python app.py`}
              </pre>
            </div>
          </section>
        </div>
      </div>

      <BackendSourceViewer />
    </div>
  );
}
