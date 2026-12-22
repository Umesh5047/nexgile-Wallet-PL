import { useState, type ReactNode } from 'react';
import {
  ArrowLeftRight,
  Bug,
  CreditCard,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  Send,
  User,
  Wallet,
  X,
} from 'lucide-react';
import type { AppRoute, BackendMode, UserWallet } from '../types/wallet';
import { getInitials } from '../lib/format';

interface AppShellProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  user: UserWallet;
  mode: BackendMode;
  onSwitchDemoUser: (email: string) => void;
  onLogout: () => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{ id: AppRoute; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'balance', label: 'Wallet Balance', icon: CreditCard },
  { id: 'add-money', label: 'Add Money', icon: PlusCircle },
  { id: 'send-money', label: 'Send Money', icon: Send },
  { id: 'transactions', label: 'Transactions', icon: History },
  { id: 'debug-lab', label: 'Debug Lab', icon: Bug },
  { id: 'profile', label: 'Profile', icon: User },
];

const ROUTE_TITLES: Record<AppRoute, string> = {
  dashboard: 'Dashboard',
  balance: 'Wallet Balance',
  'add-money': 'Add Money',
  'send-money': 'Send Money',
  transactions: 'Transaction History',
  'debug-lab': 'Debug Lab',
  profile: 'Profile',
};

export function AppShell({
  route,
  onNavigate,
  user,
  mode,
  onSwitchDemoUser,
  onLogout,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const otherDemoEmail =
    user.email.toLowerCase() === 'umesh@wallet.local'
      ? 'rahul@wallet.local'
      : 'umesh@wallet.local';
  const otherDemoLabel =
    otherDemoEmail === 'rahul@wallet.local' ? 'Switch to Rahul' : 'Switch to Umesh';

  function selectRoute(next: AppRoute) {
    onNavigate(next);
    setMobileOpen(false);
  }

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-slate-900 flex">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/35 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() => selectRoute('dashboard')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <span className="h-8 w-8 rounded-lg bg-blue-700 flex items-center justify-center shrink-0">
              <Wallet className="h-4 w-4 text-white" aria-hidden="true" />
            </span>
            <span className="text-lg font-bold tracking-tight text-slate-900">
              PayLedger
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectRoute(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 space-y-2 shrink-0">
          <div className="px-3 py-2 rounded-lg bg-slate-50 flex items-center gap-3">
            <div className="h-8 w-8 rounded-full bg-blue-700 text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {getInitials(user.full_name)}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 truncate">{user.full_name}</p>
              <p className="text-xs text-slate-500 truncate">{user.wallet_number}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onSwitchDemoUser(otherDemoEmail);
              setMobileOpen(false);
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-blue-700 hover:bg-blue-50 transition-colors whitespace-nowrap"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {otherDemoLabel}
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">PayLedger</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="text-base font-semibold text-slate-900 truncate">
                {ROUTE_TITLES[route]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden md:inline text-xs text-slate-500 whitespace-nowrap">
              {mode === 'local' ? 'Local Storage Demo' : 'Flask + SQLite'}
            </span>
            {route !== 'send-money' && (
              <button
                type="button"
                onClick={() => selectRoute('send-money')}
                className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Send Money
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
