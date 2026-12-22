import type {
  BackendMode,
  DebugConfig,
  DebugSnapshot,
  DemoUserSummary,
  TransferPayload,
  TransferResult,
  UserWallet,
  WalletSummary,
  WalletTransaction,
} from '../types/wallet';
import { localDemoEngine } from './localDemoEngine';

const MODE_KEY = 'payledger_backend_mode_v1';
const API_URL_KEY = 'payledger_flask_api_url_v1';

const DEFAULT_FLASK_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'http://127.0.0.1:5000/api';

// Flask Bearer session token is kept strictly in memory (never written to localStorage).
let flaskToken: string | null = null;

export function getBackendMode(): BackendMode {
  const saved = localStorage.getItem(MODE_KEY);
  return saved === 'flask' ? 'flask' : 'local';
}

export function setBackendMode(mode: BackendMode): void {
  localStorage.setItem(MODE_KEY, mode);
  if (mode === 'local') {
    flaskToken = null;
  }
}

export function getFlaskApiUrl(): string {
  const saved = localStorage.getItem(API_URL_KEY);
  return (saved || DEFAULT_FLASK_URL).replace(/\/+$/, '');
}

export function setFlaskApiUrl(url: string): void {
  localStorage.setItem(API_URL_KEY, url.trim().replace(/\/+$/, ''));
}

async function flaskFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Content-Type', 'application/json');
  if (flaskToken) {
    headers.set('Authorization', `Bearer ${flaskToken}`);
  }
  const response = await fetch(`${getFlaskApiUrl()}${path}`, {
    ...init,
    headers,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Flask API error (${response.status})`);
  }
  return data as T;
}

export async function checkFlaskHealth(urlOverride?: string): Promise<{
  ok: boolean;
  service?: string;
  bug_mode_allowed?: boolean;
  error?: string;
}> {
  const target = (urlOverride || getFlaskApiUrl()).replace(/\/+$/, '');
  try {
    const res = await fetch(`${target}/health`, { method: 'GET' });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: 'Health check failed' };
    return {
      ok: true,
      service: data.service,
      bug_mode_allowed: Boolean(data.bug_mode_allowed),
    };
  } catch {
    return {
      ok: false,
      error: `Could not reach Python Flask API at ${target}. Make sure backend/app.py is running.`,
    };
  }
}

export const walletApi = {
  async restoreSession(mode: BackendMode): Promise<UserWallet | null> {
    if (mode === 'local') {
      return localDemoEngine.getActiveUser();
    }
    if (!flaskToken) return null;
    try {
      const data = await flaskFetch<{ user: UserWallet }>('/auth/me');
      return data.user;
    } catch {
      flaskToken = null;
      return null;
    }
  },

  async listDemoUsers(mode: BackendMode): Promise<DemoUserSummary[]> {
    if (mode === 'local') return localDemoEngine.listDemoUsers();
    const data = await flaskFetch<{ users: DemoUserSummary[] }>('/demo/users');
    return data.users;
  },

  async register(
    mode: BackendMode,
    input: { full_name: string; email: string; password: string; phone?: string },
  ): Promise<UserWallet> {
    if (mode === 'local') return localDemoEngine.register(input);
    const data = await flaskFetch<{ token: string; user: UserWallet }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    flaskToken = data.token;
    return data.user;
  },

  async login(mode: BackendMode, email: string, password: string): Promise<UserWallet> {
    if (mode === 'local') return localDemoEngine.login(email, password);
    const data = await flaskFetch<{ token: string; user: UserWallet }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    flaskToken = data.token;
    return data.user;
  },

  async logout(mode: BackendMode): Promise<void> {
    if (mode === 'local') {
      localDemoEngine.logout();
      return;
    }
    if (flaskToken) {
      await flaskFetch('/auth/logout', { method: 'POST' }).catch(() => {});
      flaskToken = null;
    }
  },

  async updateProfile(
    mode: BackendMode,
    input: { full_name: string; phone: string },
  ): Promise<UserWallet> {
    if (mode === 'local') return localDemoEngine.updateProfile(input);
    const data = await flaskFetch<{ user: UserWallet }>('/profile', {
      method: 'PUT',
      body: JSON.stringify(input),
    });
    return data.user;
  },

  async getWallet(mode: BackendMode): Promise<{ wallet: UserWallet; summary: WalletSummary }> {
    if (mode === 'local') return localDemoEngine.getWallet();
    return flaskFetch<{ wallet: UserWallet; summary: WalletSummary }>('/wallet');
  },

  async addMoney(
    mode: BackendMode,
    amount: number,
    note?: string,
  ): Promise<{ transaction: WalletTransaction; balance: number }> {
    if (mode === 'local') return localDemoEngine.addMoney(amount, note);
    return flaskFetch('/wallet/add', {
      method: 'POST',
      body: JSON.stringify({ amount, note }),
    });
  },

  async sendMoney(mode: BackendMode, payload: TransferPayload): Promise<TransferResult> {
    if (mode === 'local') return localDemoEngine.sendMoney(payload);
    return flaskFetch<TransferResult>('/transfers', {
      method: 'POST',
      headers: { 'X-Request-Id': payload.request_id },
      body: JSON.stringify(payload),
    });
  },

  async refundTransaction(
    mode: BackendMode,
    txId: number,
  ): Promise<{ transaction: WalletTransaction; triggered_bugs: TransferResult['triggered_bugs'] }> {
    if (mode === 'local') return localDemoEngine.refundTransaction(txId);
    return flaskFetch(`/transactions/${txId}/refund`, {
      method: 'POST',
    });
  },

  async listTransactions(
    mode: BackendMode,
    scope: 'mine' | 'all' = 'mine',
  ): Promise<WalletTransaction[]> {
    if (mode === 'local') return localDemoEngine.listTransactions(scope);
    const data = await flaskFetch<{ transactions: WalletTransaction[] }>(
      `/transactions?scope=${scope}`,
    );
    return data.transactions;
  },

  async getDebugConfig(mode: BackendMode): Promise<DebugConfig> {
    if (mode === 'local') return localDemoEngine.getDebugConfig();
    const data = await flaskFetch<{ config: DebugConfig }>('/debug/config');
    return data.config;
  },

  async updateDebugConfig(
    mode: BackendMode,
    patch: Partial<DebugConfig>,
  ): Promise<DebugConfig> {
    if (mode === 'local') return localDemoEngine.updateDebugConfig(patch);
    const data = await flaskFetch<{ config: DebugConfig }>('/debug/config', {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
    return data.config;
  },

  async getDebugSnapshot(mode: BackendMode): Promise<DebugSnapshot> {
    if (mode === 'local') return localDemoEngine.getDebugSnapshot();
    return flaskFetch<DebugSnapshot>('/debug/snapshot');
  },

  async resetDemoData(mode: BackendMode): Promise<void> {
    if (mode === 'local') {
      localDemoEngine.resetDemoData();
      return;
    }
    await flaskFetch('/debug/reset', { method: 'POST' });
  },
};
