import type {
  BugFlag,
  DebugConfig,
  DebugSnapshot,
  DemoUserSummary,
  TransferPayload,
  TransferResult,
  UserWallet,
  WalletSummary,
  WalletTransaction,
} from '../types/wallet';

const STORAGE_KEY = 'payledger_local_demo_v1';
const ACTIVE_USER_KEY = 'payledger_local_active_user_v1';

interface StoredUser {
  id: number;
  full_name: string;
  email: string;
  password_demo_hash: string;
  phone: string;
  is_demo: boolean;
  wallet_number: string;
  currency: string;
  balance_paise: number;
  created_at: string;
}

interface LocalDatabase {
  users: StoredUser[];
  transactions: WalletTransaction[];
  debug_config: DebugConfig;
  next_user_id: number;
  next_tx_id: number;
}

const DEMO_DEFAULT_PASSWORD = 'Password123!';

function quickHash(input: string): string {
  // Deterministic non-cryptographic fingerprint used solely for simulated browser-only demo accounts.
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

function createInitialDb(): LocalDatabase {
  const now = new Date().toISOString();
  return {
    users: [
      {
        id: 1,
        full_name: 'Umesh',
        email: 'umesh@wallet.local',
        password_demo_hash: quickHash(`umesh@wallet.local:${DEMO_DEFAULT_PASSWORD}`),
        phone: '+91 98765 43210',
        is_demo: true,
        wallet_number: 'PL-1001-UMESH',
        currency: 'INR',
        balance_paise: 1000000, // ₹10,000.00
        created_at: now,
      },
      {
        id: 2,
        full_name: 'Rahul',
        email: 'rahul@wallet.local',
        password_demo_hash: quickHash(`rahul@wallet.local:${DEMO_DEFAULT_PASSWORD}`),
        phone: '+91 98765 43211',
        is_demo: true,
        wallet_number: 'PL-1002-RAHUL',
        currency: 'INR',
        balance_paise: 100000, // ₹1,000.00
        created_at: now,
      },
    ],
    transactions: [],
    debug_config: {
      bug_duplicate_retry: true,
      bug_wrong_status: false,
      bug_debit_only: false,
      bug_race_condition: false,
      bug_duplicate_refund: true,
      expected_total_paise: 1100000,
    },
    next_user_id: 3,
    next_tx_id: 1,
  };
}

function readDb(): LocalDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createInitialDb();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as LocalDatabase;
    if (!Array.isArray(parsed.users) || !Array.isArray(parsed.transactions)) {
      throw new Error('Corrupt local demo store');
    }
    return parsed;
  } catch {
    const seed = createInitialDb();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    return seed;
  }
}

function writeDb(db: LocalDatabase): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function toUserWallet(u: StoredUser): UserWallet {
  return {
    id: u.id,
    full_name: u.full_name,
    email: u.email,
    phone: u.phone,
    is_demo: u.is_demo,
    wallet_number: u.wallet_number,
    currency: u.currency,
    balance_paise: u.balance_paise,
    balance: Math.round(u.balance_paise) / 100,
    created_at: u.created_at,
  };
}

function toPaise(amount: number): number {
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0 || num > 10_000_000) {
    throw new Error('Enter a valid simulated amount between ₹0.01 and ₹1,00,00,000.');
  }
  return Math.round(num * 100);
}

function shortRef(prefix: string): string {
  return `${prefix}-${Math.random().toString(16).slice(2, 10).toUpperCase()}`;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getActiveUserId(): number | null {
  const raw = localStorage.getItem(ACTIVE_USER_KEY);
  if (!raw) return null;
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function setActiveUserId(id: number | null): void {
  if (id === null) {
    localStorage.removeItem(ACTIVE_USER_KEY);
  } else {
    localStorage.setItem(ACTIVE_USER_KEY, String(id));
  }
}

function requireLocalUser(): { db: LocalDatabase; user: StoredUser } {
  const id = getActiveUserId();
  if (!id) throw new Error('Authentication required.');
  const db = readDb();
  const user = db.users.find((u) => u.id === id);
  if (!user) throw new Error('Session expired. Please sign in again.');
  return { db, user };
}

export const localDemoEngine = {
  getActiveUser(): UserWallet | null {
    const id = getActiveUserId();
    if (!id) return null;
    const db = readDb();
    const user = db.users.find((u) => u.id === id);
    return user ? toUserWallet(user) : null;
  },

  listDemoUsers(): DemoUserSummary[] {
    const db = readDb();
    return db.users.map((u) => ({
      id: u.id,
      full_name: u.full_name,
      email: u.email,
      is_demo: u.is_demo,
      wallet_number: u.wallet_number,
    }));
  },

  register(input: {
    full_name: string;
    email: string;
    password: string;
    phone?: string;
  }): UserWallet {
    const fullName = input.full_name.trim();
    const email = input.email.trim().toLowerCase();
    const phone = (input.phone ?? '').trim();
    if (fullName.length < 2 || fullName.length > 80) {
      throw new Error('Full name must be between 2 and 80 characters.');
    }
    if (!email.includes('@') || email.length > 120) {
      throw new Error('Enter a valid email address.');
    }
    if (input.password.length < 8) {
      throw new Error('Password must be at least 8 characters.');
    }

    const db = readDb();
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      throw new Error('An account with this email already exists.');
    }

    const id = db.next_user_id++;
    const user: StoredUser = {
      id,
      full_name: fullName,
      email,
      password_demo_hash: quickHash(`${email}:${input.password}`),
      phone,
      is_demo: false,
      wallet_number: `PL-${1000 + id}-${Math.random().toString(16).slice(2, 6).toUpperCase()}`,
      currency: 'INR',
      balance_paise: 0,
      created_at: new Date().toISOString(),
    };
    db.users.push(user);
    writeDb(db);
    setActiveUserId(user.id);
    return toUserWallet(user);
  },

  login(emailInput: string, password: string): UserWallet {
    const email = emailInput.trim().toLowerCase();
    if (!email || !password) {
      throw new Error('Email and password are required.');
    }
    const db = readDb();
    const user = db.users.find((u) => u.email.toLowerCase() === email);
    const expectedHash = quickHash(`${email}:${password}`);
    if (!user || user.password_demo_hash !== expectedHash) {
      throw new Error('Invalid email or password.');
    }
    setActiveUserId(user.id);
    return toUserWallet(user);
  },

  quickSwitchDemo(emailInput: string): UserWallet {
    const email = emailInput.trim().toLowerCase();
    const db = readDb();
    const user = db.users.find((u) => u.email.toLowerCase() === email && u.is_demo);
    if (!user) throw new Error('Demo account not found.');
    setActiveUserId(user.id);
    return toUserWallet(user);
  },

  logout(): void {
    setActiveUserId(null);
  },

  updateProfile(input: { full_name: string; phone: string }): UserWallet {
    const { db, user } = requireLocalUser();
    const fullName = input.full_name.trim();
    const phone = input.phone.trim();
    if (fullName.length < 2 || fullName.length > 80) {
      throw new Error('Full name must be between 2 and 80 characters.');
    }
    user.full_name = fullName;
    user.phone = phone;
    writeDb(db);
    return toUserWallet(user);
  },

  getWallet(): { wallet: UserWallet; summary: WalletSummary } {
    const { db, user } = requireLocalUser();
    let inflowPaise = 0;
    let outflowPaise = 0;
    let txCount = 0;
    for (const tx of db.transactions) {
      if (tx.sender_user_id === user.id || tx.receiver_user_id === user.id) {
        txCount++;
      }
      if (tx.receiver_user_id === user.id) {
        inflowPaise += tx.amount_paise;
      }
      if (tx.sender_user_id === user.id && tx.tx_type === 'TRANSFER') {
        outflowPaise += tx.amount_paise;
      }
    }
    return {
      wallet: toUserWallet(user),
      summary: {
        inflow: inflowPaise / 100,
        outflow: outflowPaise / 100,
        transaction_count: txCount,
      },
    };
  },

  addMoney(amount: number, note?: string): { transaction: WalletTransaction; balance: number } {
    const { db, user } = requireLocalUser();
    const amountPaise = toPaise(amount);
    user.balance_paise += amountPaise;
    db.debug_config.expected_total_paise += amountPaise;

    const tx: WalletTransaction = {
      id: db.next_tx_id++,
      tx_ref: shortRef('DEP'),
      request_id: shortRef('REQ'),
      tx_type: 'DEPOSIT',
      sender_user_id: null,
      sender_name: 'Simulated Bank',
      sender_email: null,
      receiver_user_id: user.id,
      receiver_name: user.full_name,
      receiver_email: user.email,
      amount_paise: amountPaise,
      amount: amountPaise / 100,
      status: 'COMPLETED',
      actual_effect: 'NORMAL',
      note: (note ?? '').trim() || 'Simulated wallet top-up',
      bug_flags: [],
      parent_tx_id: null,
      refund_count: 0,
      created_at: new Date().toISOString(),
    };
    db.transactions.unshift(tx);
    writeDb(db);
    return { transaction: tx, balance: user.balance_paise / 100 };
  },

  async sendMoney(payload: TransferPayload): Promise<TransferResult> {
    const initial = requireLocalUser();
    const senderId = initial.user.id;
    const receiverEmail = payload.receiver_email.trim().toLowerCase();
    const amountPaise = toPaise(payload.amount);
    const requestId = (payload.request_id || shortRef('REQ')).trim();
    const note = (payload.note ?? '').trim() || 'Simulated transfer';

    if (!receiverEmail) throw new Error('Recipient email is required.');
    if (receiverEmail === initial.user.email.toLowerCase()) {
      throw new Error('Cannot transfer money to the same wallet.');
    }

    const receiverInitial = initial.db.users.find(
      (u) => u.email.toLowerCase() === receiverEmail,
    );
    if (!receiverInitial) throw new Error('Recipient wallet not found.');

    const cfg = initial.db.debug_config;
    const bugDuplicateRetry = cfg.bug_duplicate_retry;
    const bugWrongStatus = cfg.bug_wrong_status || payload.simulate_bug === 'wrong_status';
    const bugDebitOnly = cfg.bug_debit_only || payload.simulate_bug === 'debit_only';
    const bugRaceCondition = cfg.bug_race_condition || payload.simulate_bug === 'race_condition';

    // BUG 1: Duplicate money transfers on retried request_id (intentionally no dedup!)
    const priorSameReq = initial.db.transactions.filter(
      (t) => t.tx_type === 'TRANSFER' && t.request_id === requestId,
    ).length;

    const triggeredBugs: BugFlag[] = [];
    if (priorSameReq > 0 && bugDuplicateRetry) {
      triggeredBugs.push('DUPLICATE_RETRY');
    }

    // BUG 4: Snapshot balance before async pause so concurrent calls overwrite each other
    const senderBalanceSnapshot = initial.user.balance_paise;
    const receiverBalanceSnapshot = receiverInitial.balance_paise;
    if (senderBalanceSnapshot < amountPaise) {
      throw new Error('Insufficient wallet balance.');
    }

    if (bugRaceCondition) {
      triggeredBugs.push('RACE_CONDITION');
      await delay(250);
    }

    // Re-read storage after delay to simulate separate DB statements without locks
    const db = readDb();
    const sender = db.users.find((u) => u.id === senderId)!;
    const receiver = db.users.find((u) => u.id === receiverInitial.id)!;

    // Non-atomic debit commit
    if (bugRaceCondition) {
      sender.balance_paise = senderBalanceSnapshot - amountPaise;
    } else {
      sender.balance_paise -= amountPaise;
    }

    // BUG 3: Sender debited without receiver being credited
    if (bugDebitOnly) {
      triggeredBugs.push('DEBIT_WITHOUT_CREDIT');
      let status: WalletTransaction['status'] = 'FAILED';
      if (bugWrongStatus) {
        status = 'COMPLETED';
        triggeredBugs.push('WRONG_STATUS');
      }
      const tx: WalletTransaction = {
        id: db.next_tx_id++,
        tx_ref: shortRef('TXN'),
        request_id: requestId,
        tx_type: 'TRANSFER',
        sender_user_id: sender.id,
        sender_name: sender.full_name,
        sender_email: sender.email,
        receiver_user_id: receiver.id,
        receiver_name: receiver.full_name,
        receiver_email: receiver.email,
        amount_paise: amountPaise,
        amount: amountPaise / 100,
        status,
        actual_effect: 'DEBIT_ONLY',
        note,
        bug_flags: triggeredBugs,
        parent_tx_id: null,
        refund_count: 0,
        created_at: new Date().toISOString(),
      };
      db.transactions.unshift(tx);
      writeDb(db);
      return {
        transaction: tx,
        sender_balance: sender.balance_paise / 100,
        warning:
          'Intentional Bug 3 triggered: sender was debited, receiver was NOT credited.',
        triggered_bugs: triggeredBugs,
      };
    }

    // Non-atomic receiver credit
    if (bugRaceCondition) {
      receiver.balance_paise = receiverBalanceSnapshot + amountPaise;
    } else {
      receiver.balance_paise += amountPaise;
    }

    // BUG 2: Wrong transaction status stored after a real transfer
    let status: WalletTransaction['status'] = 'COMPLETED';
    if (bugWrongStatus) {
      status = 'FAILED';
      triggeredBugs.push('WRONG_STATUS');
    }

    const tx: WalletTransaction = {
      id: db.next_tx_id++,
      tx_ref: shortRef('TXN'),
      request_id: requestId,
      tx_type: 'TRANSFER',
      sender_user_id: sender.id,
      sender_name: sender.full_name,
      sender_email: sender.email,
      receiver_user_id: receiver.id,
      receiver_name: receiver.full_name,
      receiver_email: receiver.email,
      amount_paise: amountPaise,
      amount: amountPaise / 100,
      status,
      actual_effect: 'NORMAL',
      note,
      bug_flags: triggeredBugs,
      parent_tx_id: null,
      refund_count: 0,
      created_at: new Date().toISOString(),
    };
    db.transactions.unshift(tx);
    writeDb(db);
    return {
      transaction: tx,
      sender_balance: sender.balance_paise / 100,
      triggered_bugs: triggeredBugs,
    };
  },

  refundTransaction(txId: number): { transaction: WalletTransaction; triggered_bugs: BugFlag[] } {
    const { db, user } = requireLocalUser();
    const tx = db.transactions.find((t) => t.id === txId);
    if (!tx) throw new Error('Transaction not found.');
    if (tx.tx_type !== 'TRANSFER') {
      throw new Error('Only transfer transactions can be refunded.');
    }
    if (tx.sender_user_id !== user.id && tx.receiver_user_id !== user.id) {
      throw new Error('Not authorized to refund this transaction.');
    }

    const triggeredBugs: BugFlag[] = [];
    if (tx.refund_count > 0) {
      if (!db.debug_config.bug_duplicate_refund) {
        throw new Error('Transaction was already refunded.');
      }
      triggeredBugs.push('DUPLICATE_REFUND');
    }

    const sender = db.users.find((u) => u.id === tx.sender_user_id);
    const receiver = db.users.find((u) => u.id === tx.receiver_user_id);
    if (!sender || !receiver) {
      throw new Error('Related wallet records not found.');
    }

    // BUG 5: Credit sender every time refund is called; only debit receiver on first normal refund
    sender.balance_paise += tx.amount_paise;
    if (tx.actual_effect === 'NORMAL' && tx.refund_count === 0) {
      receiver.balance_paise -= tx.amount_paise;
    }

    tx.refund_count += 1;
    tx.status = 'REFUNDED';

    const refundTx: WalletTransaction = {
      id: db.next_tx_id++,
      tx_ref: shortRef('RFD'),
      request_id: `refund-${tx.id}-${tx.refund_count}`,
      tx_type: 'REFUND',
      sender_user_id: receiver.id,
      sender_name: receiver.full_name,
      sender_email: receiver.email,
      receiver_user_id: sender.id,
      receiver_name: sender.full_name,
      receiver_email: sender.email,
      amount_paise: tx.amount_paise,
      amount: tx.amount_paise / 100,
      status: 'COMPLETED',
      actual_effect: tx.refund_count > 1 ? 'DUPLICATE_CREDIT' : 'NORMAL',
      note: `Refund for ${tx.tx_ref} (attempt #${tx.refund_count})`,
      bug_flags: triggeredBugs,
      parent_tx_id: tx.id,
      refund_count: 0,
      created_at: new Date().toISOString(),
    };
    db.transactions.unshift(refundTx);
    writeDb(db);
    return { transaction: refundTx, triggered_bugs: triggeredBugs };
  },

  listTransactions(scope: 'mine' | 'all' = 'mine'): WalletTransaction[] {
    const { db, user } = requireLocalUser();
    if (scope === 'all') {
      return [...db.transactions];
    }
    return db.transactions.filter(
      (t) => t.sender_user_id === user.id || t.receiver_user_id === user.id,
    );
  },

  getDebugConfig(): DebugConfig {
    return { ...readDb().debug_config };
  },

  updateDebugConfig(patch: Partial<DebugConfig>): DebugConfig {
    const db = readDb();
    db.debug_config = {
      ...db.debug_config,
      ...patch,
    };
    writeDb(db);
    return { ...db.debug_config };
  },

  getDebugSnapshot(): DebugSnapshot {
    const db = readDb();
    const actualTotalPaise = db.users.reduce((acc, u) => acc + u.balance_paise, 0);
    const expectedTotalPaise = db.debug_config.expected_total_paise;

    const reqCounts = new Map<string, { count: number; total_paise: number }>();
    for (const tx of db.transactions) {
      if (tx.tx_type === 'TRANSFER' && tx.request_id) {
        const entry = reqCounts.get(tx.request_id) ?? { count: 0, total_paise: 0 };
        entry.count += 1;
        entry.total_paise += tx.amount_paise;
        reqCounts.set(tx.request_id, entry);
      }
    }

    const duplicateRequests = Array.from(reqCounts.entries())
      .filter(([, v]) => v.count > 1)
      .map(([request_id, v]) => ({
        request_id,
        count: v.count,
        total_amount: v.total_paise / 100,
      }));

    return {
      wallets: db.users.map((u) => ({
        id: u.id,
        full_name: u.full_name,
        email: u.email,
        wallet_number: u.wallet_number,
        balance: u.balance_paise / 100,
      })),
      expected_total: expectedTotalPaise / 100,
      actual_total: actualTotalPaise / 100,
      delta: (actualTotalPaise - expectedTotalPaise) / 100,
      duplicate_requests: duplicateRequests,
      config: { ...db.debug_config },
    };
  },

  resetDemoData(): void {
    const currentId = getActiveUserId();
    const db = createInitialDb();
    writeDb(db);
    if (currentId && db.users.some((u) => u.id === currentId)) {
      setActiveUserId(currentId);
    } else {
      setActiveUserId(null);
    }
  },
};
