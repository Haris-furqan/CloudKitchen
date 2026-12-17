import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../../api";
import RatingForm from "../../components/RatingForm";
import TrackingMap from "../../components/TrackingMap";
import { Button, ConfirmDialog, ErrorMessage, OrderStepper, PageHeader, Spinner, StatusBadge, Textarea, Ticket, TicketDivider, TicketRow, buttonClass, useToast } from "../../components/ui";
import { useSocket } from "../../hooks/useSocket";
import { formatMoney, orderNo } from "../../utils/format";
import { statusLabel } from "../../utils/orderStatus";

export default function OrderDetail() {
  const { id } = useParams();
  const socket = useSocket();
  const toast = useToast();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try { setOrder(await api.get(`/api/orders/${id}`)); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, [id]);
  useEffect(() => { setLoading(true); load(); }, [load]);
  useEffect(() => { window.addEventListener("focus", load); return () => window.removeEventListener("focus", load); }, [load]);
  useEffect(() => {
    if (!socket) return undefined;
    const join = () => socket.emit("track-order", Number(id), (res) => { if (!res?.ok) console.warn("track-order refused"); });
    const onStatus = ({ orderId, status }) => {
      if (Number(orderId) !== Number(id)) return;
      toast.info(`Order ${orderNo(id)}: ${statusLabel(status)}`);
      load();
    };
    const onConnect = () => { join(); load(); };
    if (socket.connected) join();
    socket.on("status-update", onStatus);
    socket.on("connect", onConnect);
    return () => { socket.off("status-update", onStatus); socket.off("connect", onConnect); };
  }, [socket, id, load, toast]);

  const changeStatus = async (status, extra = {}) => {
    setSaving(true);
    try {
      const updated = await api.patch(`/api/orders/${id}/status`, { status, ...extra });
      setOrder(updated);
      setCancelOpen(false);
      toast.success(status === "completed" ? "Marked as received" : "Order cancelled");
    } catch (err) {
      toast.error(err.message);
      if (err.status === 409) await load();
    } finally { setSaving(false); }
  };

  if (loading) return <Spinner label="Loading order..." />;
  if (error) return <ErrorMessage message={error} onRetry={load} />;
  if (!order) return null;
  return (
    <div>
      <PageHeader back={<Link to="/orders">← All orders</Link>} title={`Order ${orderNo(order.id)}`} action={<StatusBadge status={order.status} />} />
      <div className="space-y-6">
        <OrderStepper status={order.status} history={order.history} reason={order.cancel_reason} />
        <Ticket>{order.items.map((item) => <TicketRow key={item.menu_item_id} label={`${item.name} x ${item.quantity}`} value={formatMoney(item.unit_price * item.quantity)} />)}<TicketDivider /><TicketRow label="Total" value={formatMoney(order.total)} strong /><TicketRow label="Payment" value={<StatusBadge status={order.payment_status} />} /><TicketDivider /><p className="pb-2 text-sm"><span className="font-semibold">Deliver to:</span> {order.delivery_address}</p>{order.status === "out_for_delivery" && order.rider_name && <p className="pb-6 text-sm"><span className="font-semibold">Rider:</span> {order.rider_name}</p>}</Ticket>
        <div className="flex flex-wrap gap-3 print:hidden">{order.status === "placed" && <Button variant="danger" onClick={() => setCancelOpen(true)}>Cancel order</Button>}{order.status === "delivered" && <Button loading={saving} onClick={() => changeStatus("completed")}>Received</Button>}<Link className={buttonClass({ variant: "outline" })} to={`/orders/${order.id}/slip`}>View slip</Link></div>
        {order.status === "out_for_delivery" && <TrackingMap orderId={order.id} deliveryLat={order.delivery_lat} deliveryLng={order.delivery_lng} />}
        {["delivered", "completed"].includes(order.status) && <RatingForm order={order} onDone={load} />}
      </div>
      <ConfirmDialog open={cancelOpen} onClose={() => setCancelOpen(false)} onConfirm={() => changeStatus("cancelled", { reason })} title="Cancel this order?" message="The kitchen may accept it at the same moment. If that happens, we will reload the latest status." confirmLabel="Cancel order" loading={saving}><Textarea label="Reason (optional)" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} /></ConfirmDialog>
    </div>
  );
}
