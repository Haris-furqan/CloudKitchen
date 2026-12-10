import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ShoppingCart } from "lucide-react";
import api from "../../api";
import { Button, Card, ErrorMessage, Input, PageHeader, QuantityStepper, Spinner, StatusBadge, Tabs, buttonClass } from "../../components/ui";
import { useCart } from "../../context/CartContext";
import { categoryIcon } from "../../utils/categoryIcon";
import { formatMoney } from "../../utils/format";

export default function Menu() {
  const cart = useCart();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { setItems(await api.get("/api/menu")); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const categories = useMemo(() => [...new Set(items.map((item) => item.category))].sort(), [items]);
  const tabs = [{ value: "all", label: "All", count: items.length }, ...categories.map((value) => ({ value, label: value, count: items.filter((item) => item.category === value).length }))];
  const shown = items.filter((item) => (category === "all" || item.category === category) && item.name.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <div>
      <PageHeader title="Menu" subtitle="Freshly prepared after you order." />
      <div className="mb-5 grid gap-4 lg:grid-cols-[minmax(240px,1fr)_2fr]"><Input label="Search menu" type="search" placeholder="Search dishes" value={search} onChange={(e) => setSearch(e.target.value)} /><div className="self-end"><Tabs label="Menu categories" tabs={tabs} value={category} onChange={setCategory} /></div></div>
      {loading ? <Spinner label="Loading menu..." /> : error ? <ErrorMessage message={error} onRetry={load} /> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((item) => {
            const Icon = categoryIcon(item.category);
            const line = cart.items.find((entry) => entry.menu_item_id === item.id);
            return <Card key={item.id} accent="orange" className="flex min-h-52 flex-col"><div className="flex items-start justify-between gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent-light text-accent-dark"><Icon size={22} aria-hidden="true" /></span>{!item.in_stock && <StatusBadge status="out" />}</div><h2 className="mt-4 text-lg font-bold">{item.name}</h2><p className="text-sm text-neutral-600">{item.category}</p><p className="mt-2 text-lg font-bold">{formatMoney(item.price)}</p><div className="mt-auto pt-4">{!item.in_stock ? <p className="text-sm font-semibold text-brand">Unavailable today</p> : line ? <QuantityStepper value={line.quantity} onChange={(quantity) => cart.setQty(item.id, quantity)} onRemove={() => cart.remove(item.id)} name={item.name} /> : <Button onClick={() => cart.add(item)}>Add</Button>}</div></Card>;
          })}
        </div>
      )}
      {!loading && !error && shown.length === 0 && <p className="rounded-card border-2 border-dashed border-line p-8 text-center text-neutral-600">No dishes match this search.</p>}
      {cart.count > 0 && <div className="fixed inset-x-4 bottom-[72px] z-[1000] sm:hidden"><Link to="/cart" className={buttonClass({ variant: "dark", block: true, size: "lg", className: "shadow-modal" })}><ShoppingCart size={20} />View cart · {cart.count} · {formatMoney(cart.total)}</Link></div>}
    </div>
  );
}
