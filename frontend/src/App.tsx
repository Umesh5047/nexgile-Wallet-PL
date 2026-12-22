import { useCallback, useEffect, useState } from 'react';
import type {
  AppRoute,
  BackendMode,
  DebugConfig,
  DebugSnapshot,
  DemoUserSummary,
  TransferPayload,
  UserWallet,
  WalletSummary,
  WalletTransaction,
} from './types/wallet';
import { getBackendMode, setBackendMode, walletApi } from './lib/walletApi';
import { AuthView } from './components/AuthView';
import { AppShell } from './components/AppShell';
import { DashboardView } from './components/DashboardView';
import { WalletBalanceView } from './components/WalletBalanceView';
import { AddMoneyView } from './components/AddMoneyView';
import { SendMoneyView } from './components/SendMoneyView';
import { TransactionsView } from './components/TransactionsView';
import { DebugLabView } from './components/DebugLabView';
import { ProfileView } from './components/ProfileView';

const EMPTY_SUMMARY: WalletSummary = {
  inflow: 0,
  outflow: 0,
  transaction_count: 0,
};

export default function App() {
  const [mode, setMode] = useState<BackendMode>(() => getBackendMode());
  const [route, setRoute] = useState<AppRoute>('dashboard');
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<UserWallet | null>(null);
  const [summary, setSummary] = useState<WalletSummary>(EMPTY_SUMMARY);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [allTransactions, setAllTransactions] = useState<WalletTransaction[]>([]);
  const [demoUsers, setDemoUsers] = useState<DemoUserSummary[]>([]);
  const [snapshot, setSnapshot] = useState<DebugSnapshot | null>(null);

  const refreshWorkspace = useCallback(async (activeMode: BackendMode) => {
    const [walletRes, myTx, allTx, users, snap] = await Promise.all([
      walletApi.getWallet(activeMode),
      walletApi.listTransactions(activeMode, 'mine'),
      walletApi.listTransactions(activeMode, 'all'),
      walletApi.listDemoUsers(activeMode),
      walletApi.getDebugSnapshot(activeMode),
    ]);
    setUser(walletRes.wallet);
    setSummary(walletRes.summary);
    setTransactions(myTx);
    setAllTransactions(allTx);
    setDemoUsers(users);
    setSnapshot(snap);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const restored = await walletApi.restoreSession(mode);
        if (!active) return;
        if (restored) {
          setUser(restored);
          await refreshWorkspace(mode);
        } else {
          setUser(null);
        }
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setBooting(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [mode, refreshWorkspace]);

  async function handleModeChange(nextMode: BackendMode) {
    if (nextMode === mode) return;
    setBackendMode(nextMode);
    setMode(nextMode);
    setUser(null);
    setTransactions([]);
    setAllTransactions([]);
    setSnapshot(null);
    setRoute('dashboard');
  }

  async function handleAuthenticated(authedUser: UserWallet) {
    setUser(authedUser);
    setRoute('dashboard');
    await refreshWorkspace(mode);
  }

  async function handleLogout() {
    await walletApi.logout(mode);
    setUser(null);
    setTransactions([]);
    setAllTransactions([]);
    setSnapshot(null);
    setRoute('dashboard');
  }

  async function handleSwitchDemoUser(email: string) {
    const switched = await walletApi.login(mode, email, 'Password123!');
    setUser(switched);
    await refreshWorkspace(mode);
  }

  async function handleAddMoney(amount: number, note: string) {
    const res = await walletApi.addMoney(mode, amount, note);
    await refreshWorkspace(mode);
    return res.transaction;
  }

  async function handleSendMoney(payload: TransferPayload) {
    const res = await walletApi.sendMoney(mode, payload);
    await refreshWorkspace(mode);
    return res;
  }

  async function handleSendConcurrent(payload: TransferPayload, count: number) {
    const calls = Array.from({ length: count }, (_, idx) =>
      walletApi.sendMoney(mode, {
        ...payload,
        request_id: `${payload.request_id}-${idx + 1}`,
      }),
    );
    const results = await Promise.all(calls);
    await refreshWorkspace(mode);
    return results;
  }

  async function handleRefund(txId: number) {
    await walletApi.refundTransaction(mode, txId);
    await refreshWorkspace(mode);
  }

  async function handleUpdateProfile(input: { full_name: string; phone: string }) {
    const updated = await walletApi.updateProfile(mode, input);
    setUser(updated);
    await refreshWorkspace(mode);
  }

  async function handleToggleBug(
    key: keyof Omit<DebugConfig, 'expected_total_paise'>,
    value: boolean,
  ) {
    await walletApi.updateDebugConfig(mode, { [key]: value });
    await refreshWorkspace(mode);
  }

  async function handleResetDemoData() {
    await walletApi.resetDemoData(mode);
    const restored = await walletApi.restoreSession(mode);
    if (restored) {
      await refreshWorkspace(mode);
    } else {
      const umesh = await walletApi.login(mode, 'umesh@wallet.local', 'Password123!');
      setUser(umesh);
      await refreshWorkspace(mode);
    }
  }

  async function handleRunRetryScenario() {
    // 1) Reset demo wallets to Umesh ₹10,000 and Rahul ₹1,000
    await walletApi.resetDemoData(mode);
    // 2) Ensure duplicate retry bug is enabled and Umesh is the active sender
    await walletApi.login(mode, 'umesh@wallet.local', 'Password123!');
    await walletApi.updateDebugConfig(mode, {
      bug_duplicate_retry: true,
      bug_debit_only: false,
      bug_wrong_status: false,
      bug_race_condition: false,
    });

    const requestId = 'RETRY-DEMO-2000';
    const payload: TransferPayload = {
      receiver_email: 'rahul@wallet.local',
      amount: 2000,
      request_id: requestId,
      note: 'Umesh to Rahul ₹2,000 retry test',
    };

    // 3) Send initial request, then retry the EXACT same request_id
    const first = await walletApi.sendMoney(mode, payload);
    const second = await walletApi.sendMoney(mode, payload);

    const snap = await walletApi.getDebugSnapshot(mode);
    await refreshWorkspace(mode);

    const umeshWallet = snap.wallets.find((w) => w.email === 'umesh@wallet.local');
    const rahulWallet = snap.wallets.find((w) => w.email === 'rahul@wallet.local');

    return {
      requestId,
      first,
      second,
      umeshAfter: umeshWallet?.balance ?? 0,
      rahulAfter: rahulWallet?.balance ?? 0,
    };
  }

  if (booting) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center">
        <p className="text-sm text-slate-500">Loading PayLedger...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthView
        mode={mode}
        onModeChange={handleModeChange}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  return (
    <AppShell
      route={route}
      onNavigate={setRoute}
      user={user}
      mode={mode}
      onSwitchDemoUser={handleSwitchDemoUser}
      onLogout={handleLogout}
    >
      {route === 'dashboard' && (
        <DashboardView
          user={user}
          summary={summary}
          transactions={transactions}
          snapshot={snapshot}
          onNavigate={setRoute}
        />
      )}

      {route === 'balance' && (
        <WalletBalanceView
          user={user}
          summary={summary}
          snapshot={snapshot}
          onNavigate={setRoute}
        />
      )}

      {route === 'add-money' && (
        <AddMoneyView
          user={user}
          transactions={transactions}
          onAddMoney={handleAddMoney}
        />
      )}

      {route === 'send-money' && (
        <SendMoneyView
          user={user}
          demoUsers={demoUsers}
          debugConfig={snapshot?.config ?? null}
          onSendMoney={handleSendMoney}
          onSendConcurrent={handleSendConcurrent}
        />
      )}

      {route === 'transactions' && (
        <TransactionsView
          user={user}
          transactions={transactions}
          allTransactions={allTransactions}
          onRefund={handleRefund}
        />
      )}

      {route === 'debug-lab' && (
        <DebugLabView
          mode={mode}
          snapshot={snapshot}
          onToggleBug={handleToggleBug}
          onRunRetryScenario={handleRunRetryScenario}
          onResetDemo={handleResetDemoData}
        />
      )}

      {route === 'profile' && (
        <ProfileView
          user={user}
          mode={mode}
          onModeChange={handleModeChange}
          onUpdateProfile={handleUpdateProfile}
          onResetDemoData={handleResetDemoData}
        />
      )}
    </AppShell>
  );
}
