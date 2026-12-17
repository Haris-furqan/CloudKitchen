# CloudKitchen — Ahsan viva notes

## 1. Why is the total calculated on the server?

The browser is controlled by the customer, so a request can contain any price. `placeOrder` in `server/controllers/orders.js` accepts only item ids and quantities, copies `menu_items.price` into `order_items.unit_price`, then sums those saved rows in PostgreSQL. The UI total is only an estimate. This prevents a customer changing Rs. 650 to Rs. 1.

Point at: `placeOrder`, especially the `INSERT ... SELECT` and `UPDATE orders SET total` queries.

## 2. How is the status machine represented?

`TRANSITIONS` in `server/services/orderStatus.js` is data: current status, next status and roles allowed. Missing edges are illegal. `changeOrderStatus` applies the same table for customer, kitchen and rider calls, so three route files cannot quietly disagree.

Point at: `TRANSITIONS`, `stockEffect`, then `changeOrderStatus`.

## 3. Why do order creation and stock deduction share one transaction?

They are one business action. If stock is unavailable, `ROLLBACK` removes the order, its lines, total and history together. If they used separate transactions, the database could contain an order the kitchen cannot cook or reduced stock without an order.

Point at: `BEGIN`, `deductStock(client, ...)`, `COMMIT` and `ROLLBACK` in `placeOrder`.

## 4. Why can `ready -> out_for_delivery` only use the claim route?

Claiming has a race: two riders can tap at once. Ashir's claim route atomically chooses one rider and checks that rider has no active delivery. A generic status patch cannot safely perform that ownership work, so `changeOrderStatus` always returns 409 with “Riders take orders with the claim button.”

Point at: the first transition check in `changeOrderStatus`.

## 5. What exactly counts as revenue?

Only orders in `delivered` or `completed`, using `delivered_at` for the chosen range. Accepted or ready food is not yet sold. Cancelled and rejected orders contribute zero even if they once had a total.

Point at: the status and `delivered_at` filters in `server/controllers/reports.js`.

## 6. What does `FOR UPDATE` do, and what does the race test prove?

`SELECT ... FOR UPDATE` locks one order row until commit or rollback. In the cancel-versus-accept demo, one request wins and changes `placed`; the second waits, sees the new status and receives 409. The test repeats this 20 times and checks exactly one success plus exactly two history rows: the original `placed` row and the winning transition.

Point at: `changeOrderStatus` and “Cancel-versus-accept race” in `scripts/test-ahsan.js`.

## 7. Why emit socket events after `COMMIT`?

The database is the truth and sockets are notifications. If an event is emitted before commit, another screen can reload before the data exists, or display a change that later rolls back. After commit, an emitter failure is logged but never turns a saved order into an HTTP failure.

Point at: the code after `client.release()` in `changeOrderStatus`, and after the transaction in `placeOrder`.

## 8. Why does `pending_bill` ignore the selected range?

It is a liability list, not a sales-period chart. Old delivered cash is still owed today. Revenue, collected cash and wastage use the selected period; every delivered/completed order still marked `pending` contributes to pending bill until staff marks it paid.

Point at: the unbounded pending-bill subquery and `pending` controller.

## 9. Why `TIMESTAMPTZ` and `Asia/Karachi`?

`TIMESTAMPTZ` stores an instant consistently. “Today” is a local business concept, so the report converts `now()` to `REPORT_TZ`, truncates to Pakistan midnight, then converts that boundary back to an instant for comparison. This remains correct if the database or deployment server uses UTC.

Point at: `orders.delivered_at` in `schema.sql` and the `bounds` CTE in `reports.js`.

## 10. Why `NUMERIC` for money?

Binary floating point cannot represent many decimal prices exactly. PostgreSQL `NUMERIC(10,2)` makes line multiplication and sums exact to the defined decimal scale. `pg` returns NUMERIC as text, so `getOrderWithItems` explicitly converts API values to JavaScript numbers only after database arithmetic is finished.

Point at: `price`, `unit_price`, `total` in the schema and conversions in `services/orders.js`.

## 11. Other short explanations

- `api.js`: paths already start with `/api`; it adds only the server origin, bearer token, JSON handling and a 15-second timeout.
- 401 handling: login/register wrong-password responses stay on the form. An authenticated request's 401 clears storage and fires `ck:unauthorized`.
- Session restore: a network failure keeps the stored user; a real 401 logs out. JWT `exp` schedules automatic logout.
- Cart isolation: storage key is `ck_cart_<userId>`, so two demo accounts in one browser do not share food.
- No menu delete: historical `order_items` still reference a dish; staff hides it with `is_available`.
- Stock lock order: status changes lock the order before ingredient rows. Every path using the same order prevents deadlocks.
- One active rider order: the partial unique index protects the rule at database level; Ashir's claim route also protects it in code.

## 12. Two-window viva demo

1. Start the API/client against a dedicated dev database, log in as Customer One in one window and Kitchen Staff in another.
2. Customer adds food, checks out and opens the new order. Show `placed` and the initial history step.
3. Until Haris's kitchen screen arrives, staff calls `PATCH /api/orders/:id/status` with `{ "status": "accepted" }` in Postman/curl. With sockets merged, the customer page reloads live; without them, focus the window to reload.
4. Have the customer try to cancel the now-accepted order. The server returns 409 and the page reloads the accepted state. Explain `FOR UPDATE`.
5. Use Ashir's claim/delivery flow and deliver with cash not collected. Show the order in Revenue → Pending bill.
6. Click “Mark as paid.” The pending list and summary refresh.
7. Open the slip, then use “Print or save as PDF.” Only the ticket prints and the filename starts `CloudKitchen-order-`.

For the automated race version, run `npm run test:ahsan` while the server is running. The out-of-stock test is intentionally labelled skipped unless `STUB_OUT_OF_STOCK_IDS` is set.
