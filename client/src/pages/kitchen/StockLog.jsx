import { useCallback, useEffect, useState } from "react";
import { History } from "lucide-react";
import { EmptyState, ErrorMessage, PageHeader, Select, Spinner, StatusBadge, Table } from "../../components/ui";
import { formatDateTime, orderNo } from "../../utils/format";
import { getIngredients, getStockMovements } from "../../services/kitchenApi";
import { useSocketEvent, useSocketReconnect } from "../../hooks/useSocket";

// Reuses the badge colours: grey = used by an order, green = added, orange = returned, red = lost.
const REASONS = {
  order: { status: "placed", label: "Order" },
  restock: { status: "paid", label: "Restock" },
  cancel: { status: "accepted", label: "Returned" },
  wastage: { status: "cancelled", label: "Wastage" },
};

const qty = (n) => Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });

export default function StockLog() {
  const [ingredients, setIngredients] = useState([]);
  const [ingredientId, setIngredientId] = useState("");
  const [reason, setReason] = useState("");
  const [limit, setLimit] = useState("50");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getIngredients().then(setIngredients).catch(() => {}); // only fills the filter list
  }, []);

  const load = useCallback(async () => {
    try {
      setError("");
      setRows(await getStockMovements({ ingredientId, reason, limit }));
    } catch (e) {
      setError(e.message || "Could not load the stock log.");
    } finally {
      setLoading(false);
    }
  }, [ingredientId, reason, limit]);

  useEffect(() => {
    load();
  }, [load]);

  useSocketEvent("new-order", load);
  useSocketReconnect(load);

  const columns = [
    { key: "created_at", header: "Time", render: (m) => <span className="tabular whitespace-nowrap">{formatDateTime(m.created_at)}</span> },
    { key: "ingredient_name", header: "Ingredient", render: (m) => <span className="font-semibold">{m.ingredient_name}</span> },
    {
      key: "change_qty",
      header: "Change",
      align: "right",
      render: (m) => {
        const n = Number(m.change_qty);
        return <span className={`tabular font-semibold ${n < 0 ? "text-brand" : "text-success"}`}>{n > 0 ? "+" : ""}{qty(n)} {m.unit}</span>;
      },
    },
    { key: "reason", header: "Reason", render: (m) => <StatusBadge status={REASONS[m.reason]?.status} label={REASONS[m.reason]?.label ?? m.reason} /> },
    { key: "order_id", header: "Order", render: (m) => (m.order_id ? <span className="tabular">{orderNo(m.order_id)}</span> : "-") },
  ];

  return (
    <div className="px-4 py-6">
      <PageHeader title="Stock log" subtitle="Every change to stock, newest first." />

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Select label="Ingredient" value={ingredientId} onChange={(e) => setIngredientId(e.target.value)}
          options={[{ value: "", label: "All ingredients" }, ...ingredients.map((i) => ({ value: String(i.id), label: i.name }))]} />
        <Select label="Reason" value={reason} onChange={(e) => setReason(e.target.value)}
          options={[{ value: "", label: "All reasons" }, ...Object.entries(REASONS).map(([value, r]) => ({ value, label: r.label }))]} />
        <Select label="Show" value={limit} onChange={(e) => setLimit(e.target.value)}
          options={[{ value: "50", label: "Last 50" }, { value: "100", label: "Last 100" }, { value: "200", label: "Last 200" }]} />
      </div>

      {loading ? (
        <Spinner label="Loading stock log..." />
      ) : error ? (
        <ErrorMessage message={error} onRetry={load} />
      ) : rows.length === 0 ? (
        <EmptyState icon={History} title="No stock changes found" text="Try a different filter." />
      ) : (
        <Table caption="Stock movements" columns={columns} rows={rows} />
      )}
    </div>
  );
}