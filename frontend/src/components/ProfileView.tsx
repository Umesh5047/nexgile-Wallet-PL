import { useState, type FormEvent } from 'react';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import type { BackendMode, UserWallet } from '../types/wallet';
import {
  checkFlaskHealth,
  getFlaskApiUrl,
  setFlaskApiUrl,
} from '../lib/walletApi';
import { formatDateTime, getInitials } from '../lib/format';

interface ProfileViewProps {
  user: UserWallet;
  mode: BackendMode;
  onModeChange: (mode: BackendMode) => void;
  onUpdateProfile: (input: { full_name: string; phone: string }) => Promise<void>;
  onResetDemoData: () => Promise<void>;
}

export function ProfileView({
  user,
  mode,
  onModeChange,
  onUpdateProfile,
  onResetDemoData,
}: ProfileViewProps) {
  const [fullName, setFullName] = useState(user.full_name);
  const [phone, setPhone] = useState(user.phone);
  const [flaskUrl, setFlaskUrl] = useState(() => getFlaskApiUrl());
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);
  const [connMsg, setConnMsg] = useState<string | null>(null);
  const [connErr, setConnErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setProfileMsg(null);
    setProfileErr(null);
    setSaving(true);
    try {
      await onUpdateProfile({ full_name: fullName, phone });
      setProfileMsg('Profile details saved.');
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  }

  async function handleVerifyFlask() {
    setConnMsg(null);
    setConnErr(null);
    setFlaskApiUrl(flaskUrl);
    const res = await checkFlaskHealth(flaskUrl);
    if (res.ok) {
      setConnMsg('Reachable: Python Flask + SQLite API is responding on localhost.');
    } else {
      setConnErr(res.error || 'Could not reach Flask backend.');
    }
  }

  async function handleReset() {
    setResetting(true);
    setProfileMsg(null);
    setProfileErr(null);
    try {
      await onResetDemoData();
      setProfileMsg('Demo wallets restored: Umesh ₹10,000.00 and Rahul ₹1,000.00.');
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Unable to reset demo data.');
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Profile</h2>
        <p className="mt-1 text-sm text-slate-500">
          Manage your account details, choose your backend storage mode, or reset demo balances.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          <div className="flex items-center gap-4 pb-5 border-b border-slate-100">
            <div className="h-14 w-14 rounded-full bg-blue-700 text-white text-lg font-semibold flex items-center justify-center shrink-0">
              {getInitials(user.full_name)}
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-slate-900 truncate">{user.full_name}</h3>
              <p className="text-sm text-slate-500 truncate">{user.email}</p>
              <p className="text-xs font-mono text-slate-400">
                {user.wallet_number} · Joined {formatDateTime(user.created_at)}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-name" className="block text-sm font-medium text-slate-700">
              Full name
            </label>
            <input
              id="profile-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-email" className="block text-sm font-medium text-slate-700">
              Email address
            </label>
            <input
              id="profile-email"
              type="email"
              disabled
              value={user.email}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-500"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-phone" className="block text-sm font-medium text-slate-700">
              Phone number
            </label>
            <input
              id="profile-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 00000"
              className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          {profileErr && (
            <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {profileErr}
            </div>
          )}

          {profileMsg && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{profileMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="px-5 h-10 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium transition-colors whitespace-nowrap"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>

        <div className="lg:col-span-5 space-y-5">
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Backend connection</h3>
              <p className="mt-1 text-xs text-slate-500">
                Switch between browser Local Storage simulation and your local Python Flask + SQLite server.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => onModeChange('local')}
                className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  mode === 'local'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Local Storage
              </button>
              <button
                type="button"
                onClick={() => onModeChange('flask')}
                className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  mode === 'flask'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Flask + SQLite
              </button>
            </div>

            <div className="space-y-2">
              <label htmlFor="flask-url" className="block text-xs font-medium text-slate-600">
                Flask API base URL
              </label>
              <div className="flex gap-2">
                <input
                  id="flask-url"
                  type="url"
                  value={flaskUrl}
                  onChange={(e) => setFlaskUrl(e.target.value)}
                  className="flex-1 h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-mono text-slate-800 focus:border-blue-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleVerifyFlask}
                  className="px-3 h-9 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap"
                >
                  Verify
                </button>
              </div>
              {connMsg && <p className="text-xs text-emerald-700">{connMsg}</p>}
              {connErr && <p className="text-xs text-red-700">{connErr}</p>}
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h3 className="text-base font-semibold text-slate-900">Reset demo state</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Clears all simulated transactions and restores Umesh to ₹10,000.00 and Rahul to ₹1,000.00 so you can rerun debugging experiments cleanly.
            </p>
            <button
              type="button"
              disabled={resetting}
              onClick={handleReset}
              className="w-full h-9 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-medium text-slate-800 inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {resetting ? 'Resetting...' : 'Reset Demo Wallets'}
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
