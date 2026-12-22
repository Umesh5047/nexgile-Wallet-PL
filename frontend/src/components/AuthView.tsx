import { useState, type FormEvent } from 'react';
import { ArrowRight, Lock, Wallet } from 'lucide-react';
import type { BackendMode, UserWallet } from '../types/wallet';
import {
  checkFlaskHealth,
  getFlaskApiUrl,
  setFlaskApiUrl,
  walletApi,
} from '../lib/walletApi';

interface AuthViewProps {
  mode: BackendMode;
  onModeChange: (mode: BackendMode) => void;
  onAuthenticated: (user: UserWallet) => void;
}

export function AuthView({ mode, onModeChange, onAuthenticated }: AuthViewProps) {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('umesh@wallet.local');
  const [password, setPassword] = useState('Password123!');
  const [phone, setPhone] = useState('');
  const [flaskUrl, setFlaskUrl] = useState(() => getFlaskApiUrl());
  const [healthNote, setHealthNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'flask') {
        setFlaskApiUrl(flaskUrl);
      }
      const user =
        tab === 'login'
          ? await walletApi.login(mode, email, password)
          : await walletApi.register(mode, {
              full_name: fullName,
              email,
              password,
              phone,
            });
      onAuthenticated(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin(demoEmail: string) {
    setError(null);
    setEmail(demoEmail);
    setPassword('Password123!');
    setTab('login');
    setLoading(true);
    try {
      if (mode === 'flask') {
        setFlaskApiUrl(flaskUrl);
      }
      const user = await walletApi.login(mode, demoEmail, 'Password123!');
      onAuthenticated(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in with demo account.');
    } finally {
      setLoading(false);
    }
  }

  async function handleTestFlask() {
    setHealthNote('Checking Flask server...');
    setError(null);
    setFlaskApiUrl(flaskUrl);
    const res = await checkFlaskHealth(flaskUrl);
    if (res.ok) {
      setHealthNote('Connected to Python Flask + SQLite backend.');
    } else {
      setHealthNote(null);
      setError(res.error || 'Could not connect to Flask server.');
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#F4F6F9]">
      {/* Left Brand Panel */}
      <aside className="lg:col-span-5 bg-[#0F2A56] text-white p-8 lg:p-12 flex flex-col justify-between">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-blue-600 flex items-center justify-center shrink-0">
            <Wallet className="h-5 w-5 text-white" aria-hidden="true" />
          </div>
          <span className="text-xl font-bold tracking-tight">PayLedger</span>
        </div>

        <div className="py-12 lg:py-0 max-w-md space-y-6">
          <h1
            className="text-3xl lg:text-4xl font-semibold tracking-tight leading-tight text-white"
            style={{ textWrap: 'balance' }}
          >
            Digital wallet ledger built for software debugging.
          </h1>
          <p className="text-sm lg:text-base text-blue-100/90 leading-relaxed">
            Phase 1 uses simulated INR balances only. Explore login, wallet top-ups,
            peer transfers, and five intentionally buggy failure modes inside an
            isolated local sandbox.
          </p>

          <div className="pt-4 border-t border-white/15 space-y-4">
            <p className="text-xs font-medium text-blue-200">Pre-seeded local demo accounts</p>
            <div className="grid grid-cols-2 gap-6">
              <div>
                <p className="text-sm font-semibold text-white">Umesh</p>
                <p className="text-xs text-blue-200/80 font-mono">umesh@wallet.local</p>
                <p className="mt-1 text-lg font-mono font-medium tabular-nums text-white">
                  ₹10,000.00
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Rahul</p>
                <p className="text-xs text-blue-200/80 font-mono">rahul@wallet.local</p>
                <p className="mt-1 text-lg font-mono font-medium tabular-nums text-white">
                  ₹1,000.00
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-blue-200/80">
          <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Simulated currency only · No real payment rails connected</span>
        </div>
      </aside>

      {/* Right Auth Form */}
      <main className="lg:col-span-7 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-md space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
            <div className="space-y-1.5">
              <h2 className="text-xl font-semibold text-slate-900">
                {tab === 'login' ? 'Sign in to your wallet' : 'Create a wallet account'}
              </h2>
              <p className="text-sm text-slate-500">
                {tab === 'login'
                  ? 'Access your simulated balance, transfers, and debugging lab.'
                  : 'Register a new simulated wallet starting at ₹0.00.'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setError(null);
                }}
                className={`py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  tab === 'login'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('register');
                  setError(null);
                  setEmail('');
                  setPassword('');
                }}
                className={`py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  tab === 'register'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Register
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {tab === 'register' && (
                <>
                  <div className="space-y-1.5">
                    <label htmlFor="auth-name" className="block text-sm font-medium text-slate-700">
                      Full name
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Priya Sharma"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="auth-phone" className="block text-sm font-medium text-slate-700">
                      Phone number <span className="text-slate-400 font-normal">(optional)</span>
                    </label>
                    <input
                      id="auth-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 00000"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                </>
              )}

              <div className="space-y-1.5">
                <label htmlFor="auth-email" className="block text-sm font-medium text-slate-700">
                  Email address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="umesh@wallet.local"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="auth-password" className="block text-sm font-medium text-slate-700">
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={tab === 'register' ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={tab === 'register' ? 'Minimum 8 characters' : 'Enter password'}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
              </div>

              {error && (
                <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
                  {error}
                </div>
              )}

              {healthNote && (
                <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-sm text-blue-800">
                  {healthNote}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full h-10 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                {loading
                  ? 'Please wait...'
                  : tab === 'login'
                    ? 'Sign In'
                    : 'Create Account'}
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </form>

            {tab === 'login' && (
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <p className="text-xs font-medium text-slate-500">Quick demo sign-in</p>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleDemoLogin('umesh@wallet.local')}
                    className="px-3 py-2.5 rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-blue-50/60 text-left transition-colors"
                  >
                    <span className="block text-sm font-medium text-slate-900">Umesh</span>
                    <span className="block text-xs text-slate-500 font-mono tabular-nums">
                      ₹10,000 demo
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleDemoLogin('rahul@wallet.local')}
                    className="px-3 py-2.5 rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-blue-50/60 text-left transition-colors"
                  >
                    <span className="block text-sm font-medium text-slate-900">Rahul</span>
                    <span className="block text-xs text-slate-500 font-mono tabular-nums">
                      ₹1,000 demo
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Data source selector */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <span className="text-xs font-medium text-slate-600">Data backend</span>
              <div className="inline-flex p-0.5 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    onModeChange('local');
                    setHealthNote(null);
                    setError(null);
                  }}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                    mode === 'local'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Local Storage
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onModeChange('flask');
                    setHealthNote(null);
                    setError(null);
                  }}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                    mode === 'flask'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Flask + SQLite
                </button>
              </div>
            </div>

            {mode === 'local' ? (
              <p className="text-xs text-slate-500 leading-relaxed">
                Runs directly in the browser with the same five intentional bugs enabled for immediate preview.
              </p>
            ) : (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={flaskUrl}
                    onChange={(e) => setFlaskUrl(e.target.value)}
                    className="flex-1 h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-mono text-slate-800 focus:border-blue-600 focus:outline-none"
                    aria-label="Python Flask API URL"
                  />
                  <button
                    type="button"
                    onClick={handleTestFlask}
                    className="px-3 h-9 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0"
                  >
                    Test
                  </button>
                </div>
                <p className="text-xs text-slate-500">
                  Start locally with <code className="font-mono text-slate-700">python backend/app.py</code>.
                </p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
