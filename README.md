# Wallet API

A small in-memory wallet service. Balances are integer paise, so the API never uses floating-point money values.

## Run

Requires Node.js 18+.

```bash
npm start
```

The server listens on `http://localhost:3000` (or `PORT=... npm start`). Run the tests with:

```bash
npm test
```

## API

- `POST /accounts` — create an account
- `POST /accounts/:id/deposits` with `{"amount": 1000}` — deposit paise
- `POST /transfers` with `{"fromAccountId":"...","toAccountId":"...","amount":250}` — transfer paise
- `GET /accounts/:id/balance` — read the balance

Transfers that would make the source balance negative are rejected with `409`. A transfer can include an `Idempotency-Key` header; repeating that key returns the original transfer result without moving money again.

Data is intentionally in memory for this take-home and is lost when the process stops.

## What I would change with more time

I would back the wallet with SQLite and use a database transaction (plus a uniqueness constraint for idempotency keys) so balances survive restarts and multiple server processes can safely share the data.
