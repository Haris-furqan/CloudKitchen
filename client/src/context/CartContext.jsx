import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "./AuthContext";
import { useToast } from "../components/ui";

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { user } = useAuth();
  const toast = useToast();
  const storageKey = user?.id ? `ck_cart_${user.id}` : null;
  const [items, setItems] = useState([]);

  useEffect(() => {
    if (!storageKey) {
      setItems([]);
      return;
    }
    try {
      setItems(JSON.parse(localStorage.getItem(storageKey)) || []);
    } catch {
      setItems([]);
    }
  }, [storageKey]);

  useEffect(() => {
    if (storageKey) localStorage.setItem(storageKey, JSON.stringify(items));
  }, [items, storageKey]);

  const add = useCallback((item) => {
    setItems((current) => {
      const found = current.find((line) => line.menu_item_id === item.id || line.menu_item_id === item.menu_item_id);
      if (found) return current.map((line) => line === found ? { ...line, quantity: Math.min(20, line.quantity + 1) } : line);
      return [...current, {
        menu_item_id: item.id ?? item.menu_item_id,
        name: item.name,
        category: item.category,
        price: Number(item.price),
        quantity: 1,
        out_of_stock: item.in_stock === false,
      }];
    });
  }, []);

  const setQty = useCallback((id, quantity) => {
    const next = Math.max(1, Math.min(20, Number(quantity)));
    setItems((current) => current.map((line) => line.menu_item_id === id ? { ...line, quantity: next } : line));
  }, []);
  const remove = useCallback((id) => setItems((current) => current.filter((line) => line.menu_item_id !== id)), []);
  const clear = useCallback(() => setItems([]), []);

  const refresh = useCallback((menu) => {
    const byId = new Map(menu.map((item) => [Number(item.id), item]));
    setItems((current) => {
      let pricesChanged = false;
      const kept = [];
      for (const line of current) {
        const fresh = byId.get(Number(line.menu_item_id));
        if (!fresh || fresh.is_available === false) {
          toast.info(`${line.name} was removed: it is no longer on the menu.`);
          continue;
        }
        if (Number(fresh.price) !== Number(line.price)) pricesChanged = true;
        kept.push({
          ...line,
          name: fresh.name,
          category: fresh.category,
          price: Number(fresh.price),
          out_of_stock: fresh.in_stock === false,
        });
      }
      if (pricesChanged) toast.info("Prices updated.");
      return kept;
    });
  }, [toast]);

  const count = items.reduce((sum, line) => sum + line.quantity, 0);
  const total = items.reduce((sum, line) => sum + line.quantity * Number(line.price), 0);
  const value = useMemo(() => ({ items, add, setQty, remove, clear, refresh, count, total }), [items, add, setQty, remove, clear, refresh, count, total]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart must be used inside CartProvider");
  return value;
}
