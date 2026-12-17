import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Banknote, CircleDollarSign, CircleX, Receipt, Trash2 } from "lucide-react";
import api from "../../api";
import { Button, ErrorMessage, PageHeader, Skeleton, StatCard, Table, Tabs, buttonClass, useToast } from "../../components/ui";
import { useSocket } from "../../hooks/useSocket";
import { formatDateTime, formatMoney, orderNo } from "../../utils/format";

const initial = { data: null, loading: true, error: "" };

export default function Revenue() {
  const toast = useToast();
  const socket = useSocket();
  const debounce = useRef(null);
  const [range, setRange] = useState("today");
  const [summary, setSummary] = useState(initial);
  const [top, setTop] = useState(initial);
  const [wastage, setWastage] = useState(initial);
  const [pending, setPending] = useState(initial);
  const [paying, setPaying] = useState(null);

  const loadSummary = useCallback(async () => { setSummary((s) => ({ ...s, loading: true, error: "" })); try { setSummary({ data: await api.get(`/api/reports/summary?range=${range}`), loading: false, error: "" }); } catch (e) { setSummary({ data: null, loading: false, error: e.message }); } }, [range]);
  const loadTop = useCallback(async () => { setTop((s) => ({ ...s, loading: true, error: "" })); try { setTop({ data: await api.get(`/api/reports/top-items?range=${range}`), loading: false, error: "" }); } catch (e) { setTop({ data: null, loading: false, error: e.message }); } }, [range]);
  const loadWastage = useCallback(async () => { setWastage((s) => ({ ...s, loading: true, error: "" })); try { setWastage({ data: await api.get(`/api/reports/wastage?range=${range}`), loading: false, error: "" }); } catch (e) { setWastage({ data: null, loading: false, error: e.message }); } }, [range]);
  const loadPending = useCallback(async () => { setPending((s) => ({ ...s, loading: true, error: "" })); try { setPending({ data: await api.get("/api/reports/pending"), loading: false, error: "" }); } catch (e) { setPending({ data: null, loading: false, error: e.message }); } }, []);
  const loadAll = useCallback(() => { loadSummary(); loadTop(); loadWastage(); loadPending(); }, [loadSummary, loadTop, loadWastage, loadPending]);
  useEffect(() => { loadAll(); }, [loadAll]);
  useEffect(() => {
    if (!socket) return undefined;
    const refreshSoon = () => { window.clearTimeout(debounce.current); debounce.current = window.setTimeout(loadAll, 1000); };
    socket.on("status-update", refreshSoon);
    socket.on("connect", loadAll);
    return () => { window.clearTimeout(debounce.current); socket.off("status-update", refreshSoon); socket.off("connect", loadAll); };
  }, [socket, loadAll]);

  const markPaid = async (order) => {
    setPaying(order.id);
    try {
      await api.patch(`/api/orders/${order.id}/payment`, { payment_status: "paid" });
      toast.success(`Order ${orderNo(order.id)} marked as paid`);
      await Promise.all([loadSummary(), loadPending()]);
    } catch (error) { toast.error(error.message); }
    finally { setPaying(null); }
  };

  const topColumns = [
    { key: "rank", header: "Rank" }, { key: "name", header: "Item" },
    { key: "quantity", header: "Quantity", align: "right" },
    { key: "revenue", header: "Revenue", align: "right", render: (row) => formatMoney(row.revenue) },
  ];
  const wasteColumns = [
    { key: "name", header: "Ingredient" }, { key: "quantity", header: "Wasted", align: "right", render: (row) => `${row.quantity} ${row.unit}` },
    { key: "loss", header: "Loss", align: "right", render: (row) => formatMoney(row.loss) },
  ];
  const pendingColumns = [
    { key: "order", header: "Order", render: (row) => <Link className={buttonClass({ variant: "ghost", size: "sm" })} to={`/orders/${row.id}/slip`}>{orderNo(row.id)}</Link> },
    { key: "customer", header: "Customer", render: (row) => <div><p className="font-semibold">{row.customer_name}</p><p className="text-xs text-neutral-600">{row.customer_phone}</p></div> },
    { key: "rider_name", header: "Rider", render: (row) => row.rider_name || "—" },
    { key: "delivered_at", header: "Delivered", render: (row) => formatDateTime(row.delivered_at) },
    { key: "total", header: "Total", align: "right", render: (row) => formatMoney(row.total) },
    { key: "pay", header: "", render: (row) => <Button size="sm" loading={paying === row.id} onClick={() => markPaid(row)}>Mark as paid</Button> },
  ];

  return (
    <div className="px-4 py-6">
      <PageHeader title="Revenue" subtitle="Delivered sales, unpaid cash and food lost to cancellations." />
      <Tabs label="Report range" tabs={[{ value: "today", label: "Today" }, { value: "week", label: "Last 7 days" }, { value: "month", label: "Last 30 days" }]} value={range} onChange={setRange} />
      <section className="mt-6" aria-label="Revenue summary">
        {summary.error && <ErrorMessage message={summary.error} onRetry={loadSummary} />}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard icon={CircleDollarSign} label="Revenue" value={formatMoney(summary.data?.revenue)} note={`${summary.data?.delivered_orders || 0} delivered orders`} tone="success" loading={summary.loading} />
          <StatCard icon={Banknote} label="Cash collected" value={formatMoney(summary.data?.cash_collected)} tone="ink" loading={summary.loading} />
          <StatCard icon={Receipt} label="Pending bill" value={formatMoney(summary.data?.pending_bill)} note="Cash not collected yet, all dates" tone="accent" loading={summary.loading} />
          <StatCard icon={Trash2} label="Wastage loss" value={formatMoney(summary.data?.wastage_loss)} note="Ingredients cooked but not sold" tone="brand" loading={summary.loading} />
          <StatCard icon={CircleX} label="Cancelled or rejected" value={`${summary.data?.cancelled_orders || 0} / ${summary.data?.rejected_orders || 0}`} note="Cancelled / rejected" tone="ink" loading={summary.loading} />
        </div>
      </section>

      <section className="mt-8"><h2 className="mb-3 text-xl font-bold">Top items</h2>{top.loading ? <Skeleton className="h-56 w-full" /> : top.error ? <ErrorMessage message={top.error} onRetry={loadTop} /> : <Table caption="Top selling menu items" columns={topColumns} rows={(top.data || []).map((row, index) => ({ ...row, rank: index + 1 }))} empty="No delivered items in this range." />}</section>
      {!wastage.loading && !wastage.error && wastage.data?.length > 0 && <section className="mt-8"><h2 className="mb-3 text-xl font-bold">Wastage by ingredient</h2><Table caption="Wastage cost by ingredient" columns={wasteColumns} rows={wastage.data} /></section>}
      {wastage.loading && <section className="mt-8"><Skeleton className="h-40 w-full" /></section>}
      {wastage.error && <section className="mt-8"><h2 className="mb-3 text-xl font-bold">Wastage by ingredient</h2><ErrorMessage message={wastage.error} onRetry={loadWastage} /></section>}
      <section className="mt-8"><h2 className="mb-1 text-xl font-bold">Pending bill</h2><p className="mb-3 text-sm text-neutral-600">All delivered orders where cash has not been recorded.</p>{pending.loading ? <Skeleton className="h-56 w-full" /> : pending.error ? <ErrorMessage message={pending.error} onRetry={loadPending} /> : <Table caption="Unpaid delivered orders" columns={pendingColumns} rows={pending.data || []} highlight={() => true} empty="No unpaid delivered orders." />}</section>
    </div>
  );
}
