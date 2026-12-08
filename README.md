# Pennywise

Pennywise is a personal finance tracker for managing accounts, recording income and expenses, and comparing spending with monthly budgets. It runs as a browser-based demo or as a self-hosted app with sign-in and a saved ledger.

[Try the GitHub Pages demo](https://ivam2280.github.io/pennywise/). The demo uses sample data, stores changes in your browser, and fetches reference rates directly from the providers. Sign-in and database storage require the server setup below.

## Screenshots

All screenshots use sample data from the demo.

### Desktop overview

![Pennywise desktop overview with balance totals, cash flow, spending categories, recent transactions, and budgets](docs/screenshots/desktop-overview.png)

The overview shows your total balance, how income and expenses compare with last month, and which budgets are close to their limits.

<details>
<summary>More desktop screenshots</summary>

#### Analytics

![Analytics report with daily cash flow, a category breakdown, a six-month chart, and a spending calendar](docs/screenshots/desktop-analytics.png)

Compare daily cash flow with the previous month, see which categories changed, and spot high-spending days in the calendar.

#### Transactions

![Transaction ledger with search, account and category filters, and CSV export](docs/screenshots/desktop-transactions.png)

Find income, expenses, and transfers by name or narrow the ledger by type, account, or category before exporting it as CSV.

#### Accounts

![Combined balance and individual balances for a card, a savings account, and cash](docs/screenshots/desktop-accounts.png)

See how your balance is distributed across accounts, open an account to edit it, or start a transfer.

#### Budgets

![Monthly budgets showing remaining amounts and a shopping category that exceeded its limit](docs/screenshots/desktop-budgets.png)

Track how much is left in each category and identify which spending limits have been exceeded.

#### Settings in dark mode

![Dark settings screen with account, language, theme, currency, and data controls](docs/screenshots/desktop-settings.png)

Manage sign-in, choose the interface language and display currency, and export your transactions.

</details>

### Mobile

| Overview | New transaction |
| --- | --- |
| <img src="docs/screenshots/mobile-overview.png" width="280" alt="Mobile overview with the total balance, cash flow chart, and bottom navigation"> | <img src="docs/screenshots/mobile-new-transaction.png" width="280" alt="Mobile expense form with amount, date, account, category, and note fields"> |
| Check your balance and monthly activity, then use the bottom navigation to switch sections. | Record an expense, income, or transfer from the same form. |

## Features

- Track balances across accounts and record transfers between them.
- Filter income and expenses by date, account, and category. Categorize new transactions with a built-in set of income and expense categories.
- Set monthly spending limits and track budget usage.
- Explore cash flow, spending by category, and month-to-month trends in interactive charts.
- View reference exchange rates and display amounts in another currency while keeping recorded amounts in the ledger currency.
- Sign in with Google or email and password, reset a password, or link both sign-in methods to the same account.
- Export transactions as CSV. Use the app in English, Ukrainian, or Russian with a light or dark theme.

## Requirements

- Node.js 22.12 or newer and npm.
- A [Firebase project with a registered Web App](https://firebase.google.com/docs/web/setup) and a [Neon PostgreSQL database](https://neon.com/docs/get-started-with-neon) for sign-in and persistent storage.

## Quick start

From the project directory, install dependencies and start the development server.

```sh
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The demo starts with sample transactions and saves changes in your browser. It works without Firebase or a database. Signed-in users have a separate ledger.

## Enable sign-in and database storage

1. Register a Web App in your Firebase project. In **Project settings → General → Your apps**, open the Web App configuration and copy the four values listed below. In **Authentication → Sign-in method**, enable **Email/Password** and **Google**. Add `localhost` and your deployment hostname to **Authentication → Settings → Authorized domains** as needed. [Email and password setup](https://firebase.google.com/docs/auth/web/password-auth) · [Google sign-in setup](https://firebase.google.com/docs/auth/web/google-signin)
2. Create a Neon database and copy its connection string. Use a separate database for each Firebase project. Ledger rows are keyed by Firebase UID within that project's user namespace. [Connect to Neon](https://neon.com/docs/connect/connect-from-any-app)
3. Create or fill in `.env` at the project root. Git ignores this file, so fresh clones need their own copy.

```dotenv
DATABASE_URL=
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_APP_ID=
HOST=127.0.0.1
PORT=4173
```

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Private Neon PostgreSQL connection string. Required for database setup and signed-in access. |
| `VITE_FIREBASE_API_KEY` | `apiKey` from the Firebase Web App configuration. |
| `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain` from the Firebase Web App configuration. |
| `VITE_FIREBASE_PROJECT_ID` | `projectId` from the Firebase Web App configuration. Also used by the server to verify tokens. |
| `VITE_FIREBASE_APP_ID` | `appId` from the Firebase Web App configuration. |
| `HOST`, `PORT` | Optional Node server bind address and port for `npm start`. Defaults to `127.0.0.1:4173`. |

Vite embeds `VITE_*` values in the browser bundle. Keep the database connection string in the server-only `DATABASE_URL` variable. [Vite environment variables](https://vite.dev/guide/env-and-mode.html)

Initialize the database and start or restart the development server.

```sh
npm run db:setup
npm run dev
```

The setup command creates `pennywise_ledgers` if needed. Open the app, sign in, and add an account or transaction to confirm storage is connected.

## Build and deploy

```sh
npm run build
npm start
```

The build emits browser assets in `dist/client/` and a Worker bundle in `dist/server/index.js`. The Node server uses the Worker bundle to serve both assets and the API. By default it listens on [http://localhost:4173](http://localhost:4173).

For hosted deployments, provide the `VITE_FIREBASE_*` variables at build time, and supply `VITE_FIREBASE_PROJECT_ID` and the `DATABASE_URL` secret at runtime. Use the same Firebase project ID in both environments. Rebuild after changing client Firebase settings.

## Project structure

| Path | Purpose |
| --- | --- |
| `src/main.jsx` | App shell, navigation, and page routing. |
| `src/model.js` | Shared ledger schema, financial calculations, categories, and demo data. |
| `src/auth.jsx`, `src/firebase.js`, `src/session.js` | Authentication UI, Firebase integration, and browser or server ledger sessions. |
| `src/analytics*.{js,jsx}`, `src/charts.jsx` | Analytics calculations and chart components. |
| `src/settings.jsx`, `src/locale.jsx`, `src/messages.js` | User preferences, formatting, and translations. |
| `server/api.mjs`, `server/store.mjs` | API routes, Firebase token verification, and Neon queries. |
| `src/reference-rates.js` | Cached reference rates from the National Bank of Ukraine with Frankfurter as a fallback. |
| `server/local.mjs`, `server/worker.mjs` | Local Node server and Worker entry point. |
| `scripts/build-worker.mjs` | Packages the browser assets and API into the Worker bundle. |

### API

| Method and path | Purpose |
| --- | --- |
| `GET /api/ledger` | Returns the authenticated user's ledger and current revision. |
| `PUT /api/ledger` | Validates and saves a ledger update. A stale revision returns HTTP 409. |
| `GET /api/rates` | Returns the available reference exchange rates, dates, and sources. |

The React client sends a Firebase ID token with ledger requests. The server verifies the token and reads or writes the row for its UID in Neon. Writes include a revision to prevent one tab from silently overwriting a newer update. [Firebase ID token verification](https://firebase.google.com/docs/auth/admin/verify-id-tokens)
