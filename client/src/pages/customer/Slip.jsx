import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../../api";
import { Button, ErrorMessage, Logo, PageHeader, Spinner, StatusBadge, Ticket, TicketDivider, TicketRow } from "../../components/ui";
import { formatDateTime, formatMoney, orderNo } from "../../utils/format";
import { useAuth } from "../../context/AuthContext";

export default function Slip() {
  const { id } = useParams();
  const { user } = useAuth();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { setOrder(await api.get(`/api/orders/${id}`)); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, [id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const previous = document.title;
    document.title = `CloudKitchen-order-${String(id).padStart(4, "0")}`;
    return () => { document.title = previous; };
  }, [id]);
  if (loading) return <Spinner label="Loading payment slip..." />;
  if (error) return <ErrorMessage message={error} onRetry={load} />;
  const stopped = ["cancelled", "rejected"].includes(order.status);
  return (
    <div>
      <PageHeader back={<Link to={user?.role === "staff" ? "/kitchen/revenue" : `/orders/${id}`}>← {user?.role === "staff" ? "Revenue" : "Order details"}</Link>} title="Payment slip" action={<Button onClick={() => window.print()}>Print or save as PDF</Button>} />
      <div id="payment-slip" className="mx-auto max-w-xl">
        <Ticket>
          <div className="text-center"><Logo className="justify-center" /><p className="mt-2 text-sm text-neutral-600">CloudKitchen, Islamabad</p><h1 className="mt-4 text-xl font-bold">Order {orderNo(order.id)}</h1><p className="text-sm text-neutral-600">{formatDateTime(order.created_at)}</p></div>
          <TicketDivider />
          <p className="text-sm"><span className="font-semibold">Customer:</span> {order.customer_name}</p><p className="mt-1 text-sm"><span className="font-semibold">Delivery address:</span> {order.delivery_address}</p>
          <TicketDivider />
          {order.items.map((item) => <TicketRow key={item.menu_item_id} label={`${item.name} x ${item.quantity}`} value={formatMoney(item.unit_price * item.quantity)} />)}
          <TicketDivider />
          {stopped ? <><TicketRow label="Status" value={<StatusBadge status={order.status} />} /><TicketRow label="Amount due" value={formatMoney(0)} strong /></> : <><TicketRow label="Total" value={formatMoney(order.total)} strong /><TicketRow label="Payment: cash on delivery" value={<StatusBadge status={order.payment_status} />} /></>}
          <p className="pb-7 pt-6 text-center text-sm font-semibold">Thank you for ordering.</p>
        </Ticket>
      </div>
    </div>
  );
}
