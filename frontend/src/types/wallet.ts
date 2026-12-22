export type BackendMode = 'local' | 'flask';

export type TransactionType = 'DEPOSIT' | 'TRANSFER' | 'REFUND';

export type TransactionStatus = 'COMPLETED' | 'PENDING' | 'FAILED' | 'REFUNDED';

export type BugFlag =
  | 'DUPLICATE_RETRY'
  | 'WRONG_STATUS'
  | 'DEBIT_WITHOUT_CREDIT'
  | 'RACE_CONDITION'
  | 'DUPLICATE_REFUND';

export interface UserWallet {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  is_demo: boolean;
  wallet_number: string;
  currency: string;
  balance_paise: number;
  balance: number;
  created_at: string;
}

export interface DemoUserSummary {
  id: number;
  full_name: string;
  email: string;
  is_demo: boolean;
  wallet_number: string;
}

export interface WalletSummary {
  inflow: number;
  outflow: number;
  transaction_count: number;
}

export interface WalletTransaction {
  id: number;
  tx_ref: string;
  request_id: string | null;
  tx_type: TransactionType;
  sender_user_id: number | null;
  sender_name: string | null;
  sender_email: string | null;
  receiver_user_id: number | null;
  receiver_name: string | null;
  receiver_email: string | null;
  amount_paise: number;
  amount: number;
  status: TransactionStatus;
  actual_effect: 'NORMAL' | 'DEBIT_ONLY' | 'DUPLICATE_CREDIT';
  note: string;
  bug_flags: BugFlag[];
  parent_tx_id: number | null;
  refund_count: number;
  created_at: string;
}

export interface DebugConfig {
  bug_duplicate_retry: boolean;
  bug_wrong_status: boolean;
  bug_debit_only: boolean;
  bug_race_condition: boolean;
  bug_duplicate_refund: boolean;
  expected_total_paise: number;
}

export interface DuplicateRequestSummary {
  request_id: string;
  count: number;
  total_amount: number;
}

export interface DebugSnapshot {
  wallets: Array<{
    id: number;
    full_name: string;
    email: string;
    wallet_number: string;
    balance: number;
  }>;
  expected_total: number;
  actual_total: number;
  delta: number;
  duplicate_requests: DuplicateRequestSummary[];
  config: DebugConfig;
}

export interface TransferPayload {
  receiver_email: string;
  amount: number;
  request_id: string;
  note?: string;
  simulate_bug?: '' | 'wrong_status' | 'debit_only' | 'race_condition';
}

export interface TransferResult {
  transaction: WalletTransaction;
  sender_balance?: number;
  warning?: string;
  triggered_bugs: BugFlag[];
}

export type AppRoute =
  | 'dashboard'
  | 'balance'
  | 'add-money'
  | 'send-money'
  | 'transactions'
  | 'debug-lab'
  | 'profile';
