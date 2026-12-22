# PayLedger Backend (Python Flask + SQLite)

This directory contains the standalone Python Flask REST API and SQLite database schema for Phase 1 of the Digital Wallet Management System.

**Important:** This backend contains five intentional money-transfer bugs strictly restricted to `localhost` (`127.0.0.1` / `::1`) when `ALLOW_INTENTIONAL_BUGS=true`. Do not deploy it to production or connect it to real payment services.

## 1. Setup & Run Locally

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
python app.py
```

The API listens on `http://127.0.0.1:5000` and automatically creates `wallet.db` from `schema.sql`, seeding:

| User | Email | Password | Initial Balance |
| --- | --- | --- | --- |
| Umesh | `umesh@wallet.local` | `Password123!` | ₹10,000.00 |
| Rahul | `rahul@wallet.local` | `Password123!` | ₹1,000.00 |

## 2. Connect the React Frontend

In the project root, set the optional API URL and start Vite:

```bash
VITE_API_BASE_URL=http://127.0.0.1:5000/api npm run dev
```

Or open **Profile** in the app and switch the data mode from **Browser Local Storage Demo** to **Python Flask API (localhost:5000)**.

## 3. Reproduce the Umesh → Rahul ₹2,000 Retry Bug with `curl`

```bash
# 1) Log in as Umesh and save the session token
TOKEN=$(curl -s -X POST http://127.0.0.1:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"umesh@wallet.local","password":"Password123!"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['token'])")

# 2) Send ₹2,000 to Rahul with a fixed request_id
curl -X POST http://127.0.0.1:5000/api/transfers \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"receiver_email":"rahul@wallet.local","amount":2000,"request_id":"retry-demo-001","note":"Phase 1 retry test"}'

# 3) Retry the EXACT same request_id (Bug 1: executes a second transfer!)
curl -X POST http://127.0.0.1:5000/api/transfers \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"receiver_email":"rahul@wallet.local","amount":2000,"request_id":"retry-demo-001","note":"Phase 1 retry test"}'

# 4) Inspect SQLite directly
sqlite3 wallet.db "SELECT tx_ref, request_id, amount_paise/100.0, status, bug_flags FROM transactions;"
```

Expected outcome after the bug reproduces:
- Umesh drops from **₹10,000** to **₹6,000** (debited twice!)
- Rahul rises from **₹1,000** to **₹5,000** (credited twice!)
- `transactions` contains **two separate rows** sharing `request_id = 'retry-demo-001'`.
