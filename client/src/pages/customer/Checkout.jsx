import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import api from "../../api";
import AddressPicker from "../../components/AddressPicker";
import { Button, ErrorMessage, PageHeader, Spinner, Textarea, Ticket, TicketDivider, TicketRow, useToast } from "../../components/ui";
import { useCart } from "../../context/CartContext";
import { formatMoney } from "../../utils/format";

export default function Checkout() {
  const cart = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const [address, setAddress] = useState("");
  const [pin, setPin] = useState({ lat: 33.6844, lng: 73.0479 });
  const [loadingMenu, setLoadingMenu] = useState(true);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState(null);
  const [addressError, setAddressError] = useState("");
  const refreshMenu = useCallback(async () => {
    setLoadingMenu(true); setError(null);
    try { cart.refresh(await api.get("/api/menu")); }
    catch (err) { setError({ message: err.message }); }
    finally { setLoadingMenu(false); }
  }, [cart.refresh]);
  useEffect(() => { refreshMenu(); }, [refreshMenu]);

  if (loadingMenu) return <Spinner label="Preparing checkout..." />;
  if (!cart.items.length) return <Navigate to="/cart" replace />;

  const place = async () => {
    const clean = address.trim();
    if (clean.length < 5 || clean.length > 300) { setAddressError("Use 5 to 300 characters."); return; }
    setAddressError(""); setError(null); setPlacing(true);
    try {
      const order = await api.post("/api/orders", {
        items: cart.items.map((item) => ({ menu_item_id: item.menu_item_id, quantity: item.quantity })),
        delivery_address: clean, delivery_lat: Number(pin.lat), delivery_lng: Number(pin.lng),
      });
      cart.clear();
      toast.success("Order placed");
      navigate(`/orders/${order.id}`, { replace: true });
    } catch (err) {
      setError({ message: err.message, items: err.data?.items || [] });
    } finally { setPlacing(false); }
  };
  const removeBlocked = () => {
    const names = new Set(error?.items || []);
    cart.items.filter((item) => names.has(item.name)).forEach((item) => cart.remove(item.menu_item_id));
    setError(null);
  };

  return (
    <div>
      <PageHeader title="Checkout" subtitle="Confirm where we should deliver your order." />
      {error && <div className="mb-4"><ErrorMessage message={error.message} onRetry={error.items?.length ? undefined : refreshMenu} />{error.items?.length > 0 && <Button className="mt-3" variant="danger" onClick={removeBlocked}>Remove them from my cart</Button>}</div>}
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <div className="space-y-5"><Textarea label="Delivery address" hint="House, street, sector and a nearby landmark." rows={4} value={address} onChange={(e) => setAddress(e.target.value)} error={addressError} /><div><p className="mb-2 text-sm font-semibold">Delivery pin</p><AddressPicker value={pin} onChange={setPin} /></div></div>
        <Ticket>{cart.items.map((item) => <TicketRow key={item.menu_item_id} label={`${item.name} x ${item.quantity}`} value={formatMoney(item.price * item.quantity)} />)}<TicketDivider /><TicketRow label="Total" value={formatMoney(cart.total)} strong /><p className="mt-4 text-sm text-neutral-600">Payment: cash on delivery</p><div className="pb-6 pt-4"><Button block size="lg" loading={placing} onClick={place}>Place order</Button></div></Ticket>
      </div>
    </div>
  );
}
