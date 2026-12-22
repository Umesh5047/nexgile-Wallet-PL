-- Digital Wallet Management System (Phase 1)
-- SQLite Database Schema
-- All monetary amounts are stored as integer paise (1 INR = 100 paise)
-- to avoid floating-point rounding noise while inspecting transfer bugs.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS wallets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL UNIQUE,
    wallet_number TEXT NOT NULL UNIQUE,
    currency TEXT NOT NULL DEFAULT 'INR',
    balance_paise INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

-- INTENTIONAL BUG NOTE (Bug 1):
-- request_id has NO UNIQUE constraint here so retried requests can insert duplicate rows.
CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tx_ref TEXT NOT NULL,
    request_id TEXT,
    tx_type TEXT NOT NULL CHECK (tx_type IN ('DEPOSIT', 'TRANSFER', 'REFUND')),
    sender_user_id INTEGER,
    receiver_user_id INTEGER,
    amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
    status TEXT NOT NULL CHECK (status IN ('COMPLETED', 'PENDING', 'FAILED', 'REFUNDED')),
    actual_effect TEXT NOT NULL DEFAULT 'NORMAL',
    note TEXT NOT NULL DEFAULT '',
    bug_flags TEXT NOT NULL DEFAULT '',
    parent_tx_id INTEGER,
    refund_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    FOREIGN KEY (sender_user_id) REFERENCES users (id),
    FOREIGN KEY (receiver_user_id) REFERENCES users (id),
    FOREIGN KEY (parent_tx_id) REFERENCES transactions (id)
);

CREATE INDEX IF NOT EXISTS idx_transactions_sender ON transactions (sender_user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_receiver ON transactions (receiver_user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_request_id ON transactions (request_id);

-- Stores local debugging switches for the 5 intentional failure modes.
CREATE TABLE IF NOT EXISTS debug_config (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    bug_duplicate_retry INTEGER NOT NULL DEFAULT 1,
    bug_wrong_status INTEGER NOT NULL DEFAULT 1,
    bug_debit_only INTEGER NOT NULL DEFAULT 1,
    bug_race_condition INTEGER NOT NULL DEFAULT 1,
    bug_duplicate_refund INTEGER NOT NULL DEFAULT 1,
    expected_total_paise INTEGER NOT NULL DEFAULT 1100000,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

INSERT OR IGNORE INTO debug_config (
    id,
    bug_duplicate_retry,
    bug_wrong_status,
    bug_debit_only,
    bug_race_condition,
    bug_duplicate_refund,
    expected_total_paise
) VALUES (1, 1, 1, 1, 1, 1, 1100000);
