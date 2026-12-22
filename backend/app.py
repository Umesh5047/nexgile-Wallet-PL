"""
PayLedger Phase 1 - Python Flask + SQLite Backend
------------------------------------------------
INTENTIONALLY BUGGY LOCAL DEMO ENVIRONMENT FOR SOFTWARE DEBUGGING.
Do NOT connect to real payment services or deploy with ALLOW_INTENTIONAL_BUGS=true.

Intentional bugs implemented in local demo mode:
  1. Duplicate money transfers when the same request_id is retried (no idempotency check).
  2. Incorrect transaction status written to the transactions table.
  3. Sender debited and committed without crediting the receiver (broken atomicity).
  4. Concurrent transfers read stale balance then overwrite it (race condition / lost update).
  5. Duplicate refund processing (no guard preventing repeated refunds on one transaction).
"""

import os
import secrets
import time
import uuid
from functools import wraps
from typing import Any, Optional

from dotenv import load_dotenv
from flask import Flask, g, jsonify, request
from flask_cors import CORS
from werkzeug.security import check_password_hash, generate_password_hash

from db import get_connection, init_db, reset_demo_data

load_dotenv()

app = Flask(__name__)
app.config["SECRET_KEY"] = os.environ.get("FLASK_SECRET_KEY") or secrets.token_hex(32)

ALLOW_INTENTIONAL_BUGS = os.environ.get("ALLOW_INTENTIONAL_BUGS", "true").lower() == "true"

ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.environ.get(
        "ALLOWED_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173",
    ).split(",")
    if origin.strip()
]

CORS(
    app,
    origins=ALLOWED_ORIGINS,
    supports_credentials=False,
    allow_headers=["Content-Type", "Authorization", "X-Request-Id"],
    methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
)

init_db()


def is_local_request() -> bool:
    """Restrict intentionally buggy endpoints to local loopback testing."""
    remote = (request.remote_addr or "").strip()
    return remote in ("127.0.0.1", "::1", "localhost")


def to_paise(amount: Any) -> Optional[int]:
    """Convert a rupee amount into integer paise with strict bounds validation."""
    try:
        value = float(amount)
    except (TypeError, ValueError):
        return None
    if value <= 0 or value > 10_000_000:
        return None
    return int(round(value * 100))


def serialize_user_wallet(row: Any) -> dict:
    return {
        "id": row["id"],
        "full_name": row["full_name"],
        "email": row["email"],
        "phone": row["phone"],
        "is_demo": bool(row["is_demo"]),
        "wallet_number": row["wallet_number"],
        "currency": row["currency"],
        "balance_paise": row["balance_paise"],
        "balance": round(row["balance_paise"] / 100.0, 2),
        "created_at": row["created_at"],
    }


def serialize_transaction(row: Any) -> dict:
    return {
        "id": row["id"],
        "tx_ref": row["tx_ref"],
        "request_id": row["request_id"],
        "tx_type": row["tx_type"],
        "sender_user_id": row["sender_user_id"],
        "sender_name": row["sender_name"],
        "sender_email": row["sender_email"],
        "receiver_user_id": row["receiver_user_id"],
        "receiver_name": row["receiver_name"],
        "receiver_email": row["receiver_email"],
        "amount_paise": row["amount_paise"],
        "amount": round(row["amount_paise"] / 100.0, 2),
        "status": row["status"],
        "actual_effect": row["actual_effect"],
        "note": row["note"],
        "bug_flags": [f for f in (row["bug_flags"] or "").split(",") if f],
        "parent_tx_id": row["parent_tx_id"],
        "refund_count": row["refund_count"],
        "created_at": row["created_at"],
    }


def fetch_debug_config(conn) -> dict:
    row = conn.execute("SELECT * FROM debug_config WHERE id = 1").fetchone()
    if row is None:
        return {
            "bug_duplicate_retry": True,
            "bug_wrong_status": False,
            "bug_debit_only": False,
            "bug_race_condition": False,
            "bug_duplicate_refund": True,
            "expected_total_paise": 1100000,
        }
    return {
        "bug_duplicate_retry": bool(row["bug_duplicate_retry"]),
        "bug_wrong_status": bool(row["bug_wrong_status"]),
        "bug_debit_only": bool(row["bug_debit_only"]),
        "bug_race_condition": bool(row["bug_race_condition"]),
        "bug_duplicate_refund": bool(row["bug_duplicate_refund"]),
        "expected_total_paise": int(row["expected_total_paise"]),
    }


def require_auth(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        auth_header = request.headers.get("Authorization", "")
        if not auth_header.startswith("Bearer "):
            return jsonify({"error": "Authentication required."}), 401
        token = auth_header[7:].strip()
        if not token:
            return jsonify({"error": "Missing session token."}), 401
        conn = get_connection()
        try:
            row = conn.execute(
                """
                SELECT u.id, u.full_name, u.email, u.phone, u.is_demo, u.created_at,
                       w.wallet_number, w.currency, w.balance_paise
                FROM sessions s
                JOIN users u ON u.id = s.user_id
                JOIN wallets w ON w.user_id = u.id
                WHERE s.token = ?
                """,
                (token,),
            ).fetchone()
            if row is None:
                return jsonify({"error": "Invalid or expired session token."}), 401
            g.current_user = serialize_user_wallet(row)
            g.session_token = token
        finally:
            conn.close()
        return fn(*args, **kwargs)

    return wrapper


def ensure_local_bug_mode():
    if not ALLOW_INTENTIONAL_BUGS:
        return jsonify({"error": "Intentional bug simulation is disabled."}), 403
    if not is_local_request():
        return jsonify({"error": "Buggy demo operations are restricted to localhost."}), 403
    return None


@app.get("/api/health")
def health():
    return jsonify(
        {
            "status": "ok",
            "service": "payledger-flask-sqlite",
            "database": "sqlite3",
            "bug_mode_allowed": ALLOW_INTENTIONAL_BUGS and is_local_request(),
        }
    )


@app.get("/api/demo/users")
def list_demo_users():
    conn = get_connection()
    try:
        rows = conn.execute(
            """
            SELECT u.id, u.full_name, u.email, u.is_demo, w.wallet_number
            FROM users u
            JOIN wallets w ON w.user_id = u.id
            ORDER BY u.is_demo DESC, u.id ASC
            """
        ).fetchall()
        return jsonify(
            {
                "users": [
                    {
                        "id": r["id"],
                        "full_name": r["full_name"],
                        "email": r["email"],
                        "is_demo": bool(r["is_demo"]),
                        "wallet_number": r["wallet_number"],
                    }
                    for r in rows
                ]
            }
        )
    finally:
        conn.close()


@app.post("/api/auth/register")
def register():
    data = request.get_json(silent=True) or {}
    full_name = str(data.get("full_name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))
    phone = str(data.get("phone", "")).strip()

    if len(full_name) < 2 or len(full_name) > 80:
        return jsonify({"error": "Full name must be between 2 and 80 characters."}), 400
    if "@" not in email or len(email) > 120:
        return jsonify({"error": "Enter a valid email address."}), 400
    if len(password) < 8:
        return jsonify({"error": "Password must be at least 8 characters."}), 400

    conn = get_connection()
    try:
        existing = conn.execute(
            "SELECT id FROM users WHERE email = ?", (email,)
        ).fetchone()
        if existing is not None:
            return jsonify({"error": "An account with this email already exists."}), 409

        pw_hash = generate_password_hash(password, method="scrypt")
        cur = conn.execute(
            """
            INSERT INTO users (full_name, email, password_hash, phone, is_demo)
            VALUES (?, ?, ?, ?, 0)
            """,
            (full_name, email, pw_hash, phone),
        )
        user_id = cur.lastrowid
        wallet_number = f"PL-{1000 + user_id}-{secrets.token_hex(2).upper()}"
        conn.execute(
            """
            INSERT INTO wallets (user_id, wallet_number, currency, balance_paise)
            VALUES (?, ?, 'INR', 0)
            """,
            (user_id, wallet_number),
        )
        token = secrets.token_urlsafe(32)
        conn.execute(
            "INSERT INTO sessions (token, user_id) VALUES (?, ?)", (token, user_id)
        )
        conn.commit()

        row = conn.execute(
            """
            SELECT u.id, u.full_name, u.email, u.phone, u.is_demo, u.created_at,
                   w.wallet_number, w.currency, w.balance_paise
            FROM users u
            JOIN wallets w ON w.user_id = u.id
            WHERE u.id = ?
            """,
            (user_id,),
        ).fetchone()
        return jsonify({"token": token, "user": serialize_user_wallet(row)}), 201
    finally:
        conn.close()


@app.post("/api/auth/login")
def login():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))

    if not email or not password:
        return jsonify({"error": "Email and password are required."}), 400

    conn = get_connection()
    try:
        user_row = conn.execute(
            """
            SELECT u.id, u.full_name, u.email, u.password_hash, u.phone, u.is_demo, u.created_at,
                   w.wallet_number, w.currency, w.balance_paise
            FROM users u
            JOIN wallets w ON w.user_id = u.id
            WHERE u.email = ?
            """,
            (email,),
        ).fetchone()
        if user_row is None or not check_password_hash(user_row["password_hash"], password):
            return jsonify({"error": "Invalid email or password."}), 401

        token = secrets.token_urlsafe(32)
        conn.execute(
            "INSERT INTO sessions (token, user_id) VALUES (?, ?)",
            (token, user_row["id"]),
        )
        conn.commit()
        return jsonify({"token": token, "user": serialize_user_wallet(user_row)})
    finally:
        conn.close()


@app.post("/api/auth/logout")
@require_auth
def logout():
    conn = get_connection()
    try:
        conn.execute("DELETE FROM sessions WHERE token = ?", (g.session_token,))
        conn.commit()
        return jsonify({"ok": True})
    finally:
        conn.close()


@app.get("/api/auth/me")
@require_auth
def me():
    return jsonify({"user": g.current_user})


@app.put("/api/profile")
@require_auth
def update_profile():
    data = request.get_json(silent=True) or {}
    full_name = str(data.get("full_name", "")).strip()
    phone = str(data.get("phone", "")).strip()
    if len(full_name) < 2 or len(full_name) > 80:
        return jsonify({"error": "Full name must be between 2 and 80 characters."}), 400
    if len(phone) > 30:
        return jsonify({"error": "Phone number is too long."}), 400

    conn = get_connection()
    try:
        conn.execute(
            "UPDATE users SET full_name = ?, phone = ? WHERE id = ?",
            (full_name, phone, g.current_user["id"]),
        )
        conn.commit()
        row = conn.execute(
            """
            SELECT u.id, u.full_name, u.email, u.phone, u.is_demo, u.created_at,
                   w.wallet_number, w.currency, w.balance_paise
            FROM users u
            JOIN wallets w ON w.user_id = u.id
            WHERE u.id = ?
            """,
            (g.current_user["id"],),
        ).fetchone()
        return jsonify({"user": serialize_user_wallet(row)})
    finally:
        conn.close()


@app.get("/api/wallet")
@require_auth
def get_wallet():
    user_id = g.current_user["id"]
    conn = get_connection()
    try:
        wallet_row = conn.execute(
            """
            SELECT u.id, u.full_name, u.email, u.phone, u.is_demo, u.created_at,
                   w.wallet_number, w.currency, w.balance_paise
            FROM users u
            JOIN wallets w ON w.user_id = u.id
            WHERE u.id = ?
            """,
            (user_id,),
        ).fetchone()
        totals = conn.execute(
            """
            SELECT
                COALESCE(SUM(CASE WHEN receiver_user_id = ? THEN amount_paise ELSE 0 END), 0) AS inflow_paise,
                COALESCE(SUM(CASE WHEN sender_user_id = ? AND tx_type = 'TRANSFER' THEN amount_paise ELSE 0 END), 0) AS outflow_paise,
                COUNT(*) AS tx_count
            FROM transactions
            WHERE sender_user_id = ? OR receiver_user_id = ?
            """,
            (user_id, user_id, user_id, user_id),
        ).fetchone()
        return jsonify(
            {
                "wallet": serialize_user_wallet(wallet_row),
                "summary": {
                    "inflow": round(totals["inflow_paise"] / 100.0, 2),
                    "outflow": round(totals["outflow_paise"] / 100.0, 2),
                    "transaction_count": totals["tx_count"],
                },
            }
        )
    finally:
        conn.close()


@app.post("/api/wallet/add")
@require_auth
def add_money():
    data = request.get_json(silent=True) or {}
    amount_paise = to_paise(data.get("amount"))
    note = str(data.get("note", "Simulated wallet top-up")).strip()[:140]
    if amount_paise is None:
        return jsonify({"error": "Enter a valid simulated deposit amount."}), 400

    user_id = g.current_user["id"]
    tx_ref = f"DEP-{uuid.uuid4().hex[:8].upper()}"

    conn = get_connection()
    try:
        conn.execute(
            """
            UPDATE wallets
            SET balance_paise = balance_paise + ?,
                updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
            WHERE user_id = ?
            """,
            (amount_paise, user_id),
        )
        conn.execute(
            """
            UPDATE debug_config
            SET expected_total_paise = expected_total_paise + ?,
                updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
            WHERE id = 1
            """,
            (amount_paise,),
        )
        cur = conn.execute(
            """
            INSERT INTO transactions (
                tx_ref, request_id, tx_type, sender_user_id, receiver_user_id,
                amount_paise, status, actual_effect, note, bug_flags
            )
            VALUES (?, ?, 'DEPOSIT', NULL, ?, ?, 'COMPLETED', 'NORMAL', ?, '')
            """,
            (tx_ref, str(uuid.uuid4()), user_id, amount_paise, note or "Simulated wallet top-up"),
        )
        conn.commit()
        tx_row = _fetch_tx_by_id(conn, cur.lastrowid)
        wallet_row = conn.execute(
            "SELECT balance_paise FROM wallets WHERE user_id = ?", (user_id,)
        ).fetchone()
        return jsonify(
            {
                "transaction": serialize_transaction(tx_row),
                "balance": round(wallet_row["balance_paise"] / 100.0, 2),
            }
        ), 201
    finally:
        conn.close()


def _fetch_tx_by_id(conn, tx_id: int):
    return conn.execute(
        """
        SELECT t.*,
               su.full_name AS sender_name, su.email AS sender_email,
               ru.full_name AS receiver_name, ru.email AS receiver_email
        FROM transactions t
        LEFT JOIN users su ON su.id = t.sender_user_id
        LEFT JOIN users ru ON ru.id = t.receiver_user_id
        WHERE t.id = ?
        """,
        (tx_id,),
    ).fetchone()


@app.post("/api/transfers")
@require_auth
def send_money():
    """
    INTENTIONALLY BUGGY TRANSFER ENDPOINT (Local Demo Only)
    Demonstrates Bugs 1, 2, 3, and 4 depending on debug_config flags.
    """
    guard = ensure_local_bug_mode()
    if guard is not None:
        return guard

    data = request.get_json(silent=True) or {}
    receiver_email = str(data.get("receiver_email", "")).strip().lower()
    amount_paise = to_paise(data.get("amount"))
    note = str(data.get("note", "")).strip()[:140]
    request_id = str(
        data.get("request_id") or request.headers.get("X-Request-Id") or uuid.uuid4()
    ).strip()[:100]
    simulate_override = str(data.get("simulate_bug", "")).strip()

    if not receiver_email:
        return jsonify({"error": "Recipient email is required."}), 400
    if amount_paise is None:
        return jsonify({"error": "Enter a valid positive amount."}), 400

    sender_id = g.current_user["id"]
    if receiver_email == g.current_user["email"].lower():
        return jsonify({"error": "Cannot transfer money to the same wallet."}), 400

    conn = get_connection()
    try:
        receiver = conn.execute(
            """
            SELECT u.id, u.full_name, u.email, w.balance_paise
            FROM users u
            JOIN wallets w ON w.user_id = u.id
            WHERE u.email = ?
            """,
            (receiver_email,),
        ).fetchone()
        if receiver is None:
            return jsonify({"error": "Recipient wallet not found."}), 404

        cfg = fetch_debug_config(conn)
        bug_duplicate_retry = cfg["bug_duplicate_retry"]
        bug_wrong_status = cfg["bug_wrong_status"] or simulate_override == "wrong_status"
        bug_debit_only = cfg["bug_debit_only"] or simulate_override == "debit_only"
        bug_race_condition = cfg["bug_race_condition"] or simulate_override == "race_condition"

        # ------------------------------------------------------------------
        # BUG 1: Duplicate money transfers when the same request is retried.
        # We query existing rows ONLY to tag bug_flags for the debugger UI,
        # intentionally NOT rejecting or deduplicating the retry!
        # ------------------------------------------------------------------
        prior_same_req = conn.execute(
            "SELECT COUNT(*) AS cnt FROM transactions WHERE request_id = ? AND tx_type = 'TRANSFER'",
            (request_id,),
        ).fetchone()["cnt"]

        triggered_bugs = []
        if prior_same_req > 0 and bug_duplicate_retry:
            triggered_bugs.append("DUPLICATE_RETRY")

        # ------------------------------------------------------------------
        # BUG 4: Concurrent transfers causing inconsistent balances.
        # Read balance into Python memory, pause to widen the race window,
        # and later write back the stale computed balance instead of an
        # atomic SQL decrement inside a locked transaction.
        # ------------------------------------------------------------------
        sender_wallet = conn.execute(
            "SELECT balance_paise FROM wallets WHERE user_id = ?", (sender_id,)
        ).fetchone()
        sender_balance_snapshot = sender_wallet["balance_paise"]

        if sender_balance_snapshot < amount_paise:
            return jsonify({"error": "Insufficient wallet balance."}), 400

        if bug_race_condition:
            triggered_bugs.append("RACE_CONDITION")
            time.sleep(0.25)

        receiver_wallet = conn.execute(
            "SELECT balance_paise FROM wallets WHERE user_id = ?", (receiver["id"],)
        ).fetchone()
        receiver_balance_snapshot = receiver_wallet["balance_paise"]

        # Non-atomic update #1: Debit sender and COMMIT immediately!
        if bug_race_condition:
            new_sender_balance = sender_balance_snapshot - amount_paise
            conn.execute(
                """
                UPDATE wallets
                SET balance_paise = ?,
                    updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
                WHERE user_id = ?
                """,
                (new_sender_balance, sender_id),
            )
        else:
            conn.execute(
                """
                UPDATE wallets
                SET balance_paise = balance_paise - ?,
                    updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
                WHERE user_id = ?
                """,
                (amount_paise, sender_id),
            )
        conn.commit()  # INTENTIONAL: commits debit separately from credit!

        tx_ref = f"TXN-{uuid.uuid4().hex[:8].upper()}"

        # ------------------------------------------------------------------
        # BUG 3: Sender debited without receiver being credited.
        # Simulate a downstream failure AFTER the debit was committed.
        # ------------------------------------------------------------------
        if bug_debit_only:
            triggered_bugs.append("DEBIT_WITHOUT_CREDIT")
            status = "FAILED" if not bug_wrong_status else "COMPLETED"
            if bug_wrong_status:
                triggered_bugs.append("WRONG_STATUS")
            cur = conn.execute(
                """
                INSERT INTO transactions (
                    tx_ref, request_id, tx_type, sender_user_id, receiver_user_id,
                    amount_paise, status, actual_effect, note, bug_flags
                )
                VALUES (?, ?, 'TRANSFER', ?, ?, ?, ?, 'DEBIT_ONLY', ?, ?)
                """,
                (
                    tx_ref,
                    request_id,
                    sender_id,
                    receiver["id"],
                    amount_paise,
                    status,
                    note or "Simulated transfer",
                    ",".join(triggered_bugs),
                ),
            )
            conn.commit()
            tx_row = _fetch_tx_by_id(conn, cur.lastrowid)
            return jsonify(
                {
                    "transaction": serialize_transaction(tx_row),
                    "warning": "Intentional Bug 3 triggered: sender was debited, receiver was NOT credited.",
                    "triggered_bugs": triggered_bugs,
                }
            ), 201

        # Non-atomic update #2: Credit receiver in a separate statement
        if bug_race_condition:
            new_receiver_balance = receiver_balance_snapshot + amount_paise
            conn.execute(
                """
                UPDATE wallets
                SET balance_paise = ?,
                    updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
                WHERE user_id = ?
                """,
                (new_receiver_balance, receiver["id"]),
            )
        else:
            conn.execute(
                """
                UPDATE wallets
                SET balance_paise = balance_paise + ?,
                    updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
                WHERE user_id = ?
                """,
                (amount_paise, receiver["id"]),
            )

        # ------------------------------------------------------------------
        # BUG 2: Incorrect transaction status.
        # Money was transferred successfully, yet ledger stores 'FAILED'.
        # ------------------------------------------------------------------
        status = "COMPLETED"
        if bug_wrong_status:
            status = "FAILED"
            triggered_bugs.append("WRONG_STATUS")

        cur = conn.execute(
            """
            INSERT INTO transactions (
                tx_ref, request_id, tx_type, sender_user_id, receiver_user_id,
                amount_paise, status, actual_effect, note, bug_flags
            )
            VALUES (?, ?, 'TRANSFER', ?, ?, ?, ?, 'NORMAL', ?, ?)
            """,
            (
                tx_ref,
                request_id,
                sender_id,
                receiver["id"],
                amount_paise,
                status,
                note or "Simulated transfer",
                ",".join(triggered_bugs),
            ),
        )
        conn.commit()
        tx_row = _fetch_tx_by_id(conn, cur.lastrowid)
        updated_sender = conn.execute(
            "SELECT balance_paise FROM wallets WHERE user_id = ?", (sender_id,)
        ).fetchone()
        return jsonify(
            {
                "transaction": serialize_transaction(tx_row),
                "sender_balance": round(updated_sender["balance_paise"] / 100.0, 2),
                "triggered_bugs": triggered_bugs,
            }
        ), 201
    finally:
        conn.close()


@app.post("/api/transactions/<int:tx_id>/refund")
@require_auth
def refund_transaction(tx_id: int):
    """
    BUG 5: Duplicate refund processing.
    Intentionally does NOT block refunding a transaction that was already refunded.
    """
    guard = ensure_local_bug_mode()
    if guard is not None:
        return guard

    conn = get_connection()
    try:
        tx = conn.execute("SELECT * FROM transactions WHERE id = ?", (tx_id,)).fetchone()
        if tx is None:
            return jsonify({"error": "Transaction not found."}), 404
        if tx["tx_type"] != "TRANSFER":
            return jsonify({"error": "Only transfer transactions can be refunded."}), 400
        if (
            tx["sender_user_id"] != g.current_user["id"]
            and tx["receiver_user_id"] != g.current_user["id"]
        ):
            return jsonify({"error": "Not authorized to refund this transaction."}), 403

        cfg = fetch_debug_config(conn)
        triggered_bugs = []
        if tx["refund_count"] > 0:
            if not cfg["bug_duplicate_refund"]:
                return jsonify({"error": "Transaction was already refunded."}), 409
            triggered_bugs.append("DUPLICATE_REFUND")

        # Credit sender back without verifying receiver balance or prior refund state
        conn.execute(
            """
            UPDATE wallets
            SET balance_paise = balance_paise + ?,
                updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
            WHERE user_id = ?
            """,
            (tx["amount_paise"], tx["sender_user_id"]),
        )
        # Deduct receiver only on normal transfers (leaves money duplicated on repeat refund!)
        if tx["actual_effect"] == "NORMAL" and tx["refund_count"] == 0:
            conn.execute(
                """
                UPDATE wallets
                SET balance_paise = balance_paise - ?,
                    updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
                WHERE user_id = ?
                """,
                (tx["amount_paise"], tx["receiver_user_id"]),
            )

        conn.execute(
            """
            UPDATE transactions
            SET refund_count = refund_count + 1,
                status = 'REFUNDED'
            WHERE id = ?
            """,
            (tx_id,),
        )
        refund_ref = f"RFD-{uuid.uuid4().hex[:8].upper()}"
        cur = conn.execute(
            """
            INSERT INTO transactions (
                tx_ref, request_id, tx_type, sender_user_id, receiver_user_id,
                amount_paise, status, actual_effect, note, bug_flags, parent_tx_id
            )
            VALUES (?, ?, 'REFUND', ?, ?, ?, 'COMPLETED', ?, ?, ?, ?)
            """,
            (
                refund_ref,
                f"refund-{tx_id}-{tx['refund_count'] + 1}",
                tx["receiver_user_id"],
                tx["sender_user_id"],
                tx["amount_paise"],
                "DUPLICATE_CREDIT" if tx["refund_count"] > 0 else "NORMAL",
                f"Refund for {tx['tx_ref']} (attempt #{tx['refund_count'] + 1})",
                ",".join(triggered_bugs),
                tx_id,
            ),
        )
        conn.commit()
        refund_row = _fetch_tx_by_id(conn, cur.lastrowid)
        return jsonify(
            {
                "transaction": serialize_transaction(refund_row),
                "triggered_bugs": triggered_bugs,
            }
        ), 201
    finally:
        conn.close()


@app.get("/api/transactions")
@require_auth
def list_transactions():
    scope = request.args.get("scope", "mine")
    user_id = g.current_user["id"]
    conn = get_connection()
    try:
        if scope == "all":
            rows = conn.execute(
                """
                SELECT t.*,
                       su.full_name AS sender_name, su.email AS sender_email,
                       ru.full_name AS receiver_name, ru.email AS receiver_email
                FROM transactions t
                LEFT JOIN users su ON su.id = t.sender_user_id
                LEFT JOIN users ru ON ru.id = t.receiver_user_id
                ORDER BY t.id DESC
                """
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT t.*,
                       su.full_name AS sender_name, su.email AS sender_email,
                       ru.full_name AS receiver_name, ru.email AS receiver_email
                FROM transactions t
                LEFT JOIN users su ON su.id = t.sender_user_id
                LEFT JOIN users ru ON ru.id = t.receiver_user_id
                WHERE t.sender_user_id = ? OR t.receiver_user_id = ?
                ORDER BY t.id DESC
                """,
                (user_id, user_id),
            ).fetchall()
        return jsonify({"transactions": [serialize_transaction(r) for r in rows]})
    finally:
        conn.close()


@app.get("/api/debug/config")
@require_auth
def get_debug_config():
    conn = get_connection()
    try:
        return jsonify({"config": fetch_debug_config(conn)})
    finally:
        conn.close()


@app.put("/api/debug/config")
@require_auth
def update_debug_config():
    guard = ensure_local_bug_mode()
    if guard is not None:
        return guard

    data = request.get_json(silent=True) or {}
    conn = get_connection()
    try:
        current = fetch_debug_config(conn)
        next_cfg = {
            "bug_duplicate_retry": int(bool(data.get("bug_duplicate_retry", current["bug_duplicate_retry"]))),
            "bug_wrong_status": int(bool(data.get("bug_wrong_status", current["bug_wrong_status"]))),
            "bug_debit_only": int(bool(data.get("bug_debit_only", current["bug_debit_only"]))),
            "bug_race_condition": int(bool(data.get("bug_race_condition", current["bug_race_condition"]))),
            "bug_duplicate_refund": int(bool(data.get("bug_duplicate_refund", current["bug_duplicate_refund"]))),
        }
        conn.execute(
            """
            UPDATE debug_config
            SET bug_duplicate_retry = ?,
                bug_wrong_status = ?,
                bug_debit_only = ?,
                bug_race_condition = ?,
                bug_duplicate_refund = ?,
                updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
            WHERE id = 1
            """,
            (
                next_cfg["bug_duplicate_retry"],
                next_cfg["bug_wrong_status"],
                next_cfg["bug_debit_only"],
                next_cfg["bug_race_condition"],
                next_cfg["bug_duplicate_refund"],
            ),
        )
        conn.commit()
        return jsonify({"config": fetch_debug_config(conn)})
    finally:
        conn.close()


@app.get("/api/debug/snapshot")
@require_auth
def debug_snapshot():
    conn = get_connection()
    try:
        wallets = conn.execute(
            """
            SELECT u.id, u.full_name, u.email, w.wallet_number, w.balance_paise
            FROM users u
            JOIN wallets w ON w.user_id = u.id
            ORDER BY u.is_demo DESC, u.id ASC
            """
        ).fetchall()
        cfg = fetch_debug_config(conn)
        actual_total_paise = sum(r["balance_paise"] for r in wallets)
        expected_total_paise = cfg["expected_total_paise"]
        duplicate_rows = conn.execute(
            """
            SELECT request_id, COUNT(*) AS cnt, SUM(amount_paise) AS total_paise
            FROM transactions
            WHERE tx_type = 'TRANSFER' AND request_id IS NOT NULL
            GROUP BY request_id
            HAVING COUNT(*) > 1
            """
        ).fetchall()
        return jsonify(
            {
                "wallets": [
                    {
                        "id": r["id"],
                        "full_name": r["full_name"],
                        "email": r["email"],
                        "wallet_number": r["wallet_number"],
                        "balance": round(r["balance_paise"] / 100.0, 2),
                    }
                    for r in wallets
                ],
                "expected_total": round(expected_total_paise / 100.0, 2),
                "actual_total": round(actual_total_paise / 100.0, 2),
                "delta": round((actual_total_paise - expected_total_paise) / 100.0, 2),
                "duplicate_requests": [
                    {
                        "request_id": r["request_id"],
                        "count": r["cnt"],
                        "total_amount": round(r["total_paise"] / 100.0, 2),
                    }
                    for r in duplicate_rows
                ],
                "config": cfg,
            }
        )
    finally:
        conn.close()


@app.post("/api/debug/reset")
@require_auth
def debug_reset():
    guard = ensure_local_bug_mode()
    if guard is not None:
        return guard
    reset_demo_data()
    return jsonify({"ok": True, "message": "Demo wallets reset to Umesh ₹10,000 and Rahul ₹1,000."})


if __name__ == "__main__":
    host = os.environ.get("FLASK_HOST", "127.0.0.1")
    port = int(os.environ.get("FLASK_PORT", "5000"))
    debug = os.environ.get("FLASK_DEBUG", "true").lower() == "true"
    app.run(host=host, port=port, debug=debug, threaded=True)
