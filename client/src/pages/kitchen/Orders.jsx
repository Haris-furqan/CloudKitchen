import { useCallback, useEffect, useRef, useState } from "react";
import { ClipboardList } from "lucide-react";
import {
  Button, Card, ConfirmDialog, EmptyState, ErrorMessage, PageHeader,
  Spinner, Tabs, Textarea, useToast,
} from "../../components/ui";
import { formatMoney, orderNo, timeAgo } from "../../utils/format";
import { statusLabel } from "../../utils/orderStatus";
import { getKitchenOrders, setOrderStatus } from "../../services/kitchenApi";
import { useSocketEvent, useSocketReconnect } from "../../hooks/useSocket";

const ACTIVE = ["placed", "accepted", "ready"];
const COLUMNS = [
  { status: "placed", title: "Placed", empty: "No new orders.", accent: "ink" },
  { status: "accepted", title: "Accepted", empty: "Nothing is cooking.", accent: "orange" },
  { status: "ready", title: "Ready", empty: "Nothing waiting for a rider.", accent: "green" },
];

function OrderCard({ order, accent, busy, onAction }) {
  return (
    <Card accent={accent} className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-lg font-bold">{orderNo(order.id)}</p>
          <p className="text-[13px] text-neutral-600">{timeAgo(order.created_at)}</p>
        </div>
        <p className="tabular font-bold">{formatMoney(order.total)}</p>
      </div>

      <ul className="space-y-0.5 text-sm">
        {(order.items || []).map((it, i) => (
          <li key={i}>
            <span className="tabular font-semibold">{it.quantity} x</span> {it.name}
          </li>
        ))}
      </ul>

      <div className="text-[13px] text-neutral-600">
        <p className="font-semibold text-ink">{order.customer_name}</p>
        <p>{order.delivery_address}</p>
        <p>Cash on delivery</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {order.status === "placed" && (
          <>
            <Button size="sm" loading={busy} onClick={() => onAction("accept", order)}>Accept</Button>
            <Button size="sm" variant="danger" disabled={busy} onClick={() => onAction("reject", order)}>Reject</Button>
          </>
        )}
        {order.status === "accepted" && (
          <>
            <Button size="sm" variant="accent" loading={busy} onClick={() => onAction("ready", order)}>Mark ready</Button>
            <Button size="sm" variant="danger" disabled={busy} onClick={() => onAction("cancel", order)}>Cancel</Button>
          </>
        )}
        {order.status === "ready" && (
          <Button size="sm" variant="danger" disabled={busy} onClick={() => onAction("cancel", order)}>Cancel</Button>
        )}
      </div>
    </Card>
  );
}

export default function KitchenOrders() {
  const toast = useToast();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("placed");
  const [busyId, setBusyId] = useState(null);
  const [dialog, setDialog] = useState(null); // { type: "reject" | "cancel", order }
  const [cooked, setCooked] = useState("no");
  const [reason, setReason] = useState("");
  const [, tick] = useState(0);

  const ordersRef = useRef(orders);
  ordersRef.current = orders;

  // The database is the truth: always load from the API first.
  const load = useCallback(async () => {
    try {
      setError("");
      setOrders(await getKitchenOrders());
    } catch (e) {
      setError(e.message || "Could not load orders.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Keep "x min ago" fresh.
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30000);
    return () => clearInterval(t);
  }, []);

  const applyStatus = useCallback((orderId, status) => {
    setOrders((list) =>
      ACTIVE.includes(status)
        ? list.map((o) => (o.id === orderId ? { ...o, status } : o))
        : list.filter((o) => o.id !== orderId)
    );
  }, []);

  // ---- live updates ----
  useSocketEvent("new-order", (order) => {
    setOrders((list) => (list.some((o) => o.id === order.id) ? list : [...list, { items: [], ...order }]));
    toast.info(`New order ${orderNo(order.id)}`);
  });

  useSocketEvent("status-update", ({ orderId, status }) => {
    // An active order we have never seen: load it from the API.
    if (ACTIVE.includes(status) && !ordersRef.current.some((o) => o.id === orderId)) load();
    else applyStatus(orderId, status);
  });

  useSocketReconnect(load); // after a dropped connection, reload from the API

  // ---- actions ----
  async function changeStatus(order, status, extra = {}) {
    setBusyId(order.id);
    try {
      await setOrderStatus(order.id, { status, ...extra });
      applyStatus(order.id, status);
      toast.success(`${orderNo(order.id)}: ${statusLabel(status).toLowerCase()}`);
      return true;
    } catch (e) {
      toast.error(e.message || "Could not update the order.");
      return false;
    } finally {
      setBusyId(null);
    }
  }

  function onAction(action, order) {
    if (action === "accept") return changeStatus(order, "accepted");
    if (action === "ready") return changeStatus(order, "ready");
    setCooked("no");
    setReason("");
    setDialog({ type: action, order });
    return undefined;
  }

  async function confirmDialog() {
    const { type, order } = dialog;
    const note = reason.trim() || undefined;
    const ok =
      type === "reject"
        ? await changeStatus(order, "rejected", { reason: note })
        : await changeStatus(order, "cancelled", {
            cooked: order.status === "ready" ? true : cooked === "yes",
            reason: note,
          });
    if (ok) setDialog(null);
  }

  const counts = Object.fromEntries(COLUMNS.map((c) => [c.status, orders.filter((o) => o.status === c.status).length]));
  const dialogOrder = dialog?.order;

  return (
    <div className="px-4 py-6">
      <PageHeader title="Kitchen orders" subtitle="New orders appear here instantly." />

      {loading ? (
        <Spinner label="Loading orders..." />
      ) : error ? (
        <ErrorMessage message={error} onRetry={load} />
      ) : (
        <>
          <Tabs
            className="mb-4 lg:hidden"
            label="Order stages"
            value={tab}
            onChange={setTab}
            tabs={COLUMNS.map((c) => ({ value: c.status, label: c.title, count: counts[c.status] }))}
          />

          <div className="grid gap-5 lg:grid-cols-3">
            {COLUMNS.map((col) => (
              <section key={col.status} className={`${tab === col.status ? "block" : "hidden"} lg:block`}>
                <h2 className="mb-3 hidden items-center gap-2 text-lg font-bold lg:flex">
                  {col.title}
                  <span className="tabular rounded-full bg-neutral-200 px-2 text-sm">{counts[col.status]}</span>
                </h2>
                <div className="space-y-4">
                  {orders.filter((o) => o.status === col.status).length === 0 ? (
                    <EmptyState icon={ClipboardList} title={col.empty} />
                  ) : (
                    orders
                      .filter((o) => o.status === col.status)
                      .map((o) => (
                        <OrderCard key={o.id} order={o} accent={col.accent} busy={busyId === o.id} onAction={onAction} />
                      ))
                  )}
                </div>
              </section>
            ))}
          </div>
        </>
      )}

      <ConfirmDialog
        open={!!dialog}
        onClose={() => setDialog(null)}
        onConfirm={confirmDialog}
        loading={busyId !== null && !!dialog}
        title={dialog?.type === "reject" ? `Reject ${dialogOrder ? orderNo(dialogOrder.id) : ""}?` : `Cancel ${dialogOrder ? orderNo(dialogOrder.id) : ""}?`}
        message={
          dialog?.type === "reject"
            ? "The ingredients go back to stock and the customer is told the kitchen could not take the order."
            : dialogOrder?.status === "ready"
            ? "The food is already made, so it will be recorded as wasted."
            : "Choose what happened to the food."
        }
        confirmLabel={dialog?.type === "reject" ? "Reject order" : "Cancel order"}
      >
        <div className="space-y-4">
          {dialog?.type === "cancel" && dialogOrder?.status === "accepted" && (
            <fieldset className="space-y-2">
              <legend className="sr-only">Was the food cooked?</legend>
              {[
                { value: "no", label: "Not cooked yet", hint: "Ingredients go back to stock." },
                { value: "yes", label: "Already cooked", hint: "Ingredients are recorded as wasted." },
              ].map((o) => (
                <label key={o.value} className="flex cursor-pointer items-start gap-3 rounded-field border-2 border-neutral-200 p-3 has-[:checked]:border-ink">
                  <input type="radio" name="cooked" value={o.value} checked={cooked === o.value} onChange={() => setCooked(o.value)} className="mt-1 h-4 w-4 accent-brand" />
                  <span>
                    <span className="block text-sm font-semibold">{o.label}</span>
                    <span className="block text-[13px] text-neutral-600">{o.hint}</span>
                  </span>
                </label>
              ))}
            </fieldset>
          )}
          <Textarea label="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} rows={2} />
        </div>
      </ConfirmDialog>
    </div>
  );
}