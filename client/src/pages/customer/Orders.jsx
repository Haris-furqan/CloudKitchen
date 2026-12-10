import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ClipboardList } from "lucide-react";
import api from "../../api";
import { Card, EmptyState, ErrorMessage, PageHeader, Spinner, StatusBadge, buttonClass } from "../../components/ui";
import { formatDateTime, formatMoney, orderNo } from "../../utils/format";

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { setOrders(await api.get("/api/orders/my")); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { window.addEventListener("focus", load); return () => window.removeEventListener("focus", load); }, [load]);
  return (
    <div>
      <PageHeader title="My orders" subtitle="Follow active orders and open past receipts." />
      {loading ? <Spinner label="Loading orders..." /> : error ? <ErrorMessage message={error} onRetry={load} /> : orders.length === 0 ? <EmptyState icon={ClipboardList} title="No orders yet" text="Your first order will appear here." action={<Link className={buttonClass()} to="/menu">Browse the menu</Link>} /> : <div className="space-y-4">{orders.map((order) => <Card as={Link} to={`/orders/${order.id}`} key={order.id} accent="orange" className="block transition hover:-translate-y-0.5"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-bold">Order {orderNo(order.id)}</h2><p className="text-sm text-neutral-600">{formatDateTime(order.created_at)}</p></div><StatusBadge status={order.status} /></div><p className="mt-3 truncate text-sm text-neutral-600">{order.items.map((item) => `${item.name} x ${item.quantity}`).join(", ")}</p><p className="mt-2 font-bold">{formatMoney(order.total)}</p></Card>)}</div>}
    </div>
  );
}
