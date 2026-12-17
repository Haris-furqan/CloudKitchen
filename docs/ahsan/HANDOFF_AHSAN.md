# CloudKitchen — Ahsan handoff

This document describes Ahsan's frontend base, menu, ordering and reporting work. The four branches are local only; nothing has been pushed.

## 1. What is real, placeholder or stub

| Area | Files | State |
|---|---|---|
| Client foundation | `client/src/api.js`, `context/*`, `components/ProtectedRoute.jsx`, `layouts/*`, `App.jsx`, auth pages | Real |
| UI kit | `client/src/components/ui/*`, `utils/format.js`, `utils/orderStatus.js`, `utils/categoryIcon.js`, `index.css`, `pages/UiDemo.jsx` | Copied unchanged from UI kit v2 |
| Customer portal | `pages/customer/*` | Real |
| Kitchen menu and revenue | `pages/kitchen/Menu.jsx`, `Revenue.jsx` | Real |
| Kitchen teammate pages | `Orders.jsx`, `Inventory.jsx`, `Recipes.jsx`, `StockLog.jsx`, `Staff.jsx`, `LowStockAlert.jsx` | Marked placeholders for Haris |
| Rider portal and shared map/rating UI | `pages/rider/*`, `OnlineToggle.jsx`, `AddressPicker.jsx`, `TrackingMap.jsx`, `RatingForm.jsx` | Marked placeholders for Ashir |
| Socket hook | `hooks/useSocket.js` | Development stub for Haris; returns `null` so API loading/focus refresh still works |
| Menu, order and report backend | `server/routes`, `controllers`, `services` files owned by Ahsan | Real |
| Stock integration | `server/stubs/stock.stub.js` | Development stub until Haris merges stock services |
| Socket emitters | `server/stubs/emitters.stub.js` | Development stub until Haris merges emitters |
| Development database helpers | `dev_seed_ahsan.sql`, `dev_stubs_ahsan.sql`, `scripts/db-ahsan.js` | Development only; never use against the final database without choosing to |

## 2. Stub swap points

Backend teammate imports are deliberately isolated in `server/services/teamDeps.js`.

When Haris merges his implementations, change only these two export lines:

```js
export { deductStock, restoreStock, markWastage, notifyLowStock, getUnavailableMenuItemIds } from '../services/stock.js';
export { emitNewOrder, emitStatusUpdate, emitReadyOrder, emitOrderTaken } from '../socket/emitters.js';
```

Replace `client/src/hooks/useSocket.js` with Haris's provider/hook. It should export `SocketProvider` and `useSocket`; a default `useSocket` export is also compatible with Ashir's adapter.

Ashir replaces the five marked component files and the three rider page files without changing `App.jsx`, the layouts or `package.json`.

## 3. Authorized edits to teammate/shared files

- `server/app.js`: Ahsan imports and mounts `/api/menu`, `/api/orders` and `/api/reports`; every line is marked `// Ahsan:`.
- `server/sql/schema.sql`: the `-- ===== Ahsan: menu and orders =====` reset/create section follows Haris's users table.
- `server/.env.example`: Ahsan added `STUB_OUT_OF_STOCK_IDS` and `REPORT_TZ`, both marked.
- `server/package.json`: Ahsan added `db:ahsan` and `test:ahsan` scripts as required by the brief.
- `middleware/requireRole.js`: Ahsan supplied the explicitly allowed missing middleware; Haris should own or replace it.

## 4. Menu ids on a fresh database

The seven Ashir demo items keep exactly his names, categories and prices. The prompt did not include the promised 12-row table, so the final five choices are documented in section 12.

| Fresh id | Name | Category | Price (Rs.) |
|---:|---|---|---:|
| 1 | Chicken Karahi | Mains | 1850 |
| 2 | Garlic Naan | Sides | 60 |
| 3 | Zinger Burger | Burgers | 650 |
| 4 | Fries | Sides | 250 |
| 5 | Chicken Biryani | Mains | 450 |
| 6 | Seekh Kabab Roll | Rolls | 400 |
| 7 | Mint Margarita | Drinks | 220 |
| 8 | Margherita Pizza | Pizza | 900 |
| 9 | Chicken Fajita Pizza | Pizza | 1350 |
| 10 | Crispy Chicken Wrap | Wraps | 500 |
| 11 | Loaded Fries | Sides | 450 |
| 12 | Soft Drink | Drinks | 150 |

Haris should seed recipes by name, for example `(SELECT id FROM menu_items WHERE name = 'Zinger Burger')`, instead of relying on these ids after databases have evolved.

## 5. `changeOrderStatus` contract

`server/services/orderStatus.js` exports `changeOrderStatus({ orderId, newStatus, user, cooked, reason, cashCollected })`, `TRANSITIONS` and `stockEffect`.

- It begins its own transaction and locks the order with `FOR UPDATE`.
- It rejects `ready -> out_for_delivery`; Ashir's atomic claim route owns that transition.
- It checks transition, role, ownership/assignment, the `cooked` boolean and reason length itself. Direct teammate calls are safe.
- Reject/cancel restore or waste stock inside the transaction according to the README table.
- Delivery always sets `delivered_at`; `cashCollected === true` also marks payment paid.
- It commits before fetching the complete order and emitting socket notifications.
- In addition to the README events, `ready -> cancelled` emits `order-taken`. Ashir's Available page then removes the cancelled card.
- Every thrown API error has numeric `.status`.

`server/services/orders.js#getOrderWithItems` accepts an optional transaction client and converts PostgreSQL money/coordinate values to JavaScript numbers. It includes the history, rider/customer display fields needed by the UI.

## 6. Environment variables

| Variable | Purpose | Example/default |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection | `postgres://postgres:password@localhost:5432/cloudkitchen_dev` |
| `JWT_SECRET` | Haris auth signing secret | generated secret |
| `PORT` | API port | `5000` |
| `CLIENT_URL` | CORS origin | `http://localhost:5173` |
| `REPORT_TZ` | Midnight boundary for “today” | `Asia/Karachi` |
| `STUB_OUT_OF_STOCK_IDS` | Comma-separated menu ids blocked by the dev stock stub | `5` |
| `TEST_API_URL` | Optional base URL for `test:ahsan` | `http://localhost:5000` |
| `VITE_API_URL` | Client API origin | `http://localhost:5000` |

## 7. Setup on Windows

Install PostgreSQL command-line tools first, then from the repository root:

```powershell
createdb -U postgres cloudkitchen_dev
Copy-Item server\.env.example server\.env
```

Edit `server/.env` so `DATABASE_URL` ends in `cloudkitchen_dev` and set `JWT_SECRET`. The reset runner intentionally refuses a database whose name does not contain `dev` or `test`.

```powershell
Set-Location server
npm install
npm run db:ahsan
npm run dev
```

In a second terminal:

```powershell
Set-Location client
npm install
Copy-Item .env.example .env
npm run dev
```

With the development server still running, execute the automated checks in a third terminal:

```powershell
Set-Location server
npm run test:ahsan
```

Use `STUB_OUT_OF_STOCK_IDS=5` before the reset/test if the out-of-stock rollback should be exercised. The script creates only addresses beginning `TEST ORDER (ahsan)` and removes those orders and its temporary menu records in `finally`.

## 8. Integration dry run

Completed on a throwaway local branch. Ashir's real `TrackingMap`, `AddressPicker`, `RatingForm`, `OnlineToggle`, adapter, icons and every `pages/rider/*` file were copied over the placeholders. `npm run build` passed.

The first build showed one Rollup warning because `ashirDeps.js` probes `socketModule.default`. Ahsan's socket placeholder now exports `useSocket` both named and default. The second integration build completed with no warning. All copied Ashir files were restored, and the throwaway branch was deleted.

### Verification result

`npm run test:ahsan` passed every live check against a disposable PostgreSQL 16 `cloudkitchen_test` database with `STUB_OUT_OF_STOCK_IDS=5`:

- ✓ auth and role protection
- ✓ menu visibility, validation, editing and stock flags
- ✓ server-priced order placement, duplicate merging and rollback on out of stock
- ✓ every legal transition, wrong-role denial and every illegal status pair
- ✓ restore/wastage stock effects
- ✓ delivery cash and payment marking
- ✓ cancel-versus-accept concurrency, 20 out of 20 rounds
- ✓ revenue, cancelled counts, pending bills, mark-paid and invalid ranges

The disposable container was removed after testing. `npm run build` also passed after the final changes. A hands-on 390/1280 browser pass was attempted, but the in-app browser cannot reach localhost and the Windows browser helper failed to bind to Edge twice; this remains the only uncompleted check and must be done on a developer machine.

## 9. Requests to Haris

1. Return `{ user: { id, name, phone, role } }` from `GET /api/auth/me`; today it returns only id and role.
2. Use `{ error }` consistently in auth errors. Ahsan's client temporarily accepts either `error` or `message`.
3. Fix `getProfile`: it reads a token from `req.body` on a GET route and calls the async JWT verifier without `await`.
4. Do not expose raw `err.message` for unexpected 500 errors; return a generic message and log the detail server-side.
5. Take over or replace `middleware/requireRole.js`.
6. Merge the authenticated Socket.IO provider/server and allow `track-order` for the assigned rider as well as the customer and staff.
7. Seed recipes by menu-item name, not numeric id.
8. Replace the two adapter lines in `services/teamDeps.js` when stock and emitters merge.
9. In `config/db.js`, release the client returned by the startup `pool.connect()` check (or use `pool.query('SELECT 1')`). The current connection is never released and prevents scripts from ending naturally.

## 10. Requests to Ashir

1. Convert rider backend files from CommonJS to this repository's ES modules.
2. Import Ahsan's `changeOrderStatus` from `services/orderStatus.js` and `getOrderWithItems` from `services/orders.js`; delete Ashir's development versions.
3. Delete every development stub of Ahsan-owned client files before merging.
4. At the top of Ashir's schema section add `DROP TABLE IF EXISTS ratings, rider_locations CASCADE;`. Otherwise a full schema rerun can leave those tables without foreign keys after users/orders are dropped with `CASCADE`.
5. Optionally restyle slate/teal rider pages with UI kit v2 so the rider portal matches CloudKitchen's fixed red/orange/black/cream/green palette.
6. The dry run confirmed `API = '/api'`, no-body `api.post(path)` and the socket import contract.

## 11. Push and merge order

Push and merge one at a time, each after the previous branch is merged:

1. `feature/frontend-skeleton`
2. `feature/menu`
3. `feature/orders`
4. `feature/reports`

Do not merge all four independently into `main` without preserving that order because each branch starts from the preceding one.

## 12. Differences, decisions and open questions

| Evidence/conflict | Resolution |
|---|---|
| README says email auth; real Haris code and the prompt use phone auth. | Used the real phone contract. |
| README shows a `server/src` layout; the real repository has `server/routes`, `controllers`, `services`. | Followed the real layout. |
| Haris `/api/auth/me` omits name/phone, while the UI contract needs them. | Merge the response over stored login/register data; request the richer response in section 9. |
| Haris auth errors sometimes use `{ message }`, while the agreed contract uses `{ error }`. | `ApiError` reads `error` first and `message` second without changing Haris's files. |
| The prompt says “these 12 items” but contains no 12-item table. | Preserved Ashir's seven exact rows first, then chose five ordinary CloudKitchen items shown in section 4. Confirm or replace the final five before recipes are seeded. |
| Cancelled/rejected rows have no `cancelled_at`, but report counts are ranged. | Range those counts by `created_at`; revenue remains strictly ranged by `delivered_at`. |
| Staff pending-bill rows must link to the slip, but the original slip route was customer-only. | Moved only `/orders/:id/slip` under a customer-or-staff guard, outside either portal layout. Its back link is role-aware. Other customer routes remain customer-only. |
| Haris's users table uses `TIMESTAMP` for `created_at`; Ahsan orders require `TIMESTAMPTZ`. | Left Haris's table untouched and used `TIMESTAMPTZ` for all Ahsan time-sensitive tables. |
| Haris's `config/db.js` opens a startup pool client and never releases it. | Did not edit the teammate file. After all awaited work and cleanup, Ahsan's reset/test runners exit explicitly; Haris should fix the startup check. |
| The user's configured database is named `cloudkitchen`, not `dev`/`test`. | Did not reset or mutate it. Used a disposable PostgreSQL 16 `cloudkitchen_test` container; every backend test passed, then the container was removed. |
| Manual browser checks require 390 px and 1280 px. | Production and Ashir-integration builds passed. Local browser automation was blocked by tooling, so a developer still needs to open each route at those two widths before the PR. |
| UI kit `ConfirmDialog` maps danger tone to its primary red button. | Used the kit unchanged as required. |

Open confirmation: approve the five extra seed rows and prices before Haris writes recipes. No other unresolved product decision blocks integration.

## 13. Exact teammate messages

### Message to Haris

> Ahsan's four branches are ready in this order: frontend-skeleton, menu, orders, reports. Please merge them in that order. Your action items: make `/api/auth/me` return `{ user: { id, name, phone, role } }`; standardize auth errors to `{ error }`; fix the broken GET profile handler; hide raw database messages on 500s; release the startup client currently leaked by `config/db.js`; take over `requireRole`; merge Socket.IO/useSocket and let the assigned rider join `track-order`; seed recipes by menu-item name. When stock and socket emitters land, replace only the two export lines in `server/services/teamDeps.js`. I left your auth implementation otherwise untouched.

### Message to Ashir

> Ahsan's API/client contracts are ready, and your real components plus all rider pages passed a clean integration build. Keep `API = '/api'`; `api.post(path)` with no body works; `useSocket` is available named/default. Before your PR, convert the rider server code from CommonJS to ES modules, import `changeOrderStatus` and `getOrderWithItems` from Ahsan's services, delete your Ahsan dev stubs, and add `DROP TABLE IF EXISTS ratings, rider_locations CASCADE;` before your schema creates. Your pages can replace the marked placeholders directly.
