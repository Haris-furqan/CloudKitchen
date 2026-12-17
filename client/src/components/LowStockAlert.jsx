import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { TriangleAlert } from "lucide-react";
import { buttonClass, useToast } from "./ui";
import { getIngredients } from "../services/kitchenApi";
import { useSocketEvent, useSocketReconnect } from "../hooks/useSocket";

// Pages that change stock call:  window.dispatchEvent(new Event("stock-changed"))
export const STOCK_CHANGED = "stock-changed";

const qty = (n) => Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });

// Put once inside the Kitchen layout, above the page content.
export default function LowStockAlert() {
  const toast = useToast();
  const [low, setLow] = useState([]);

  const load = useCallback(async () => {
    try {
      const list = await getIngredients();
      setLow(list.filter((i) => i.is_low));
    } catch {
      /* the banner is optional: stay quiet if the request fails */
    }
  }, []);

  useEffect(() => {
    load();
    window.addEventListener(STOCK_CHANGED, load);
    return () => window.removeEventListener(STOCK_CHANGED, load);
  }, [load]);

  useSocketReconnect(load);

  // Live alert from the server after an order or wastage drops an ingredient too low.
  useSocketEvent("low-stock", (item) => {
    toast.error(`Low stock: ${item.name} (${qty(item.stock_qty)} ${item.unit} left)`);
    load();
  });

  if (low.length === 0) return null;

  return (
    <div role="alert" className="mb-5 flex flex-wrap items-center gap-3 rounded-card border-2 border-accent bg-accent-light p-4">
      <TriangleAlert aria-hidden="true" size={22} className="shrink-0 text-accent-dark" />
      <p className="min-w-0 flex-1 text-sm font-semibold">
        Low stock: {low.map((i) => `${i.name} (${qty(i.stock_qty)} ${i.unit})`).join(", ")}
      </p>
      <Link to="/kitchen/inventory" className={buttonClass({ variant: "dark", size: "sm" })}>
        Open inventory
      </Link>
    </div>
  );
}