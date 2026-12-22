"""SQLite database initialization and demo seeding for PayLedger (Phase 1)."""

import os
import sqlite3
from pathlib import Path
from werkzeug.security import generate_password_hash

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = Path(os.environ.get("SQLITE_DB_PATH", str(BASE_DIR / "wallet.db")))
SCHEMA_PATH = BASE_DIR / "schema.sql"

DEMO_USERS = [
    {
        "full_name": "Umesh",
        "email": "umesh@wallet.local",
        "password": os.environ.get("DEMO_UMESH_PASSWORD", "Password123!"),
        "phone": "+91 98765 43210",
        "wallet_number": "PL-1001-UMESH",
        "balance_paise": 1000000,  # ₹10,000.00
    },
    {
        "full_name": "Rahul",
        "email": "rahul@wallet.local",
        "password": os.environ.get("DEMO_RAHUL_PASSWORD", "Password123!"),
        "phone": "+91 98765 43211",
        "wallet_number": "PL-1002-RAHUL",
        "balance_paise": 100000,  # ₹1,000.00
    },
]

INITIAL_TOTAL_PAISE = sum(u["balance_paise"] for u in DEMO_USERS)


def get_connection() -> sqlite3.Connection:
    """Open a SQLite connection configured with row dicts and foreign keys."""
    conn = sqlite3.connect(str(DB_PATH), timeout=10.0, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db() -> None:
    """Create tables from schema.sql and seed Umesh and Rahul if missing."""
    conn = get_connection()
    try:
        schema_sql = SCHEMA_PATH.read_text(encoding="utf-8")
        conn.executescript(schema_sql)
        _seed_demo_users(conn)
        conn.commit()
    finally:
        conn.close()


def _seed_demo_users(conn: sqlite3.Connection) -> None:
    for user in DEMO_USERS:
        existing = conn.execute(
            "SELECT id FROM users WHERE email = ?", (user["email"],)
        ).fetchone()
        if existing is None:
            pw_hash = generate_password_hash(user["password"], method="scrypt")
            cursor = conn.execute(
                """
                INSERT INTO users (full_name, email, password_hash, phone, is_demo)
                VALUES (?, ?, ?, ?, 1)
                """,
                (user["full_name"], user["email"], pw_hash, user["phone"]),
            )
            user_id = cursor.lastrowid
            conn.execute(
                """
                INSERT INTO wallets (user_id, wallet_number, currency, balance_paise)
                VALUES (?, ?, 'INR', ?)
                """,
                (user_id, user["wallet_number"], user["balance_paise"]),
            )


def reset_demo_data() -> None:
    """Restore demo balances (Umesh ₹10,000, Rahul ₹1,000) and clear ledger."""
    conn = get_connection()
    try:
        conn.execute("DELETE FROM transactions")
        for user in DEMO_USERS:
            row = conn.execute(
                "SELECT id FROM users WHERE email = ?", (user["email"],)
            ).fetchone()
            if row is not None:
                conn.execute(
                    """
                    UPDATE wallets
                    SET balance_paise = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
                    WHERE user_id = ?
                    """,
                    (user["balance_paise"], row["id"]),
                )
        # Remove non-demo wallets from expected total calculation
        conn.execute("DELETE FROM sessions WHERE user_id NOT IN (SELECT id FROM users WHERE is_demo = 1)")
        conn.execute("DELETE FROM users WHERE is_demo = 0")
        conn.execute(
            """
            UPDATE debug_config
            SET expected_total_paise = ?,
                updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
            WHERE id = 1
            """,
            (INITIAL_TOTAL_PAISE,),
        )
        conn.commit()
    finally:
        conn.close()
