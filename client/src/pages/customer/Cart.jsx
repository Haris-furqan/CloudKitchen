import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ShoppingBag } from "lucide-react";
import api from "../../api";
import { Card, EmptyState, ErrorMessage, PageHeader, QuantityStepper, Spinner, StatusBadge, Ticket, TicketDivider, TicketRow, buttonClass } from "../../components/ui";
import { useCart } from "../../context/CartContext";
import { formatMoney } from "../../utils/format";

export default function Cart() {
  const cart = useCart();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const refreshMenu = useCallback(async () => {
    setLoading(true); setError("");
    try { cart.refresh(await api.get("/api/menu")); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, [cart.refresh]);
  useEffect(() => { refreshMenu(); }, [refreshMenu]);
  const blocked = cart.items.some((item) => item.out_of_stock);
  if (loading) return <Spinner label="Checking your cart..." />;
  if (error) return <ErrorMessage message={error} onRetry={refreshMenu} />;
  if (!cart.items.length) return <EmptyState icon={ShoppingBag} title="Your cart is empty" text="Choose something from the menu to start an order." action={<Link className={buttonClass()} to="/menu">Browse the menu</Link>} />;
  return (
    <div>
      <PageHeader title="Cart" subtitle={`${cart.count} item${cart.count === 1 ? "" : "s"} ready for checkout`} />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-3">{cart.items.map((item) => <Card key={item.menu_item_id} className="flex flex-wrap items-center justify-between gap-4"><div><div className="flex items-center gap-2"><h2 className="font-bold">{item.name}</h2>{item.out_of_stock && <StatusBadge status="out" />}</div><p className="text-sm text-neutral-600">{formatMoney(item.price)} each</p></div><div className="flex items-center gap-4"><QuantityStepper value={item.quantity} onChange={(quantity) => cart.setQty(item.menu_item_id, quantity)} onRemove={() => cart.remove(item.menu_item_id)} name={item.name} /><span className="min-w-24 text-right font-bold">{formatMoney(item.price * item.quantity)}</span></div></Card>)}</div>
        <div><Ticket>{cart.items.map((item) => <TicketRow key={item.menu_item_id} label={`${item.name} x ${item.quantity}`} value={formatMoney(item.price * item.quantity)} />)}<TicketDivider /><TicketRow label="Total" value={formatMoney(cart.total)} strong /><div className="pb-6 pt-4"><Link to="/checkout" aria-disabled={blocked} onClick={(event) => { if (blocked) event.preventDefault(); }} className={buttonClass({ block: true, disabled: blocked })}>Checkout</Link>{blocked && <p className="mt-2 text-sm font-semibold text-brand">Remove out-of-stock items before checkout.</p>}</div></Ticket></div>
      </div>
    </div>
  );
}
