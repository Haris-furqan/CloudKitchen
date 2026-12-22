import { useCallback, useEffect, useState } from "react";
import { Package, Plus } from "lucide-react";
import {
  Button, EmptyState, ErrorMessage, Input, Modal, PageHeader,
  Select, Spinner, StatusBadge, Table, useToast,
} from "../../components/ui";
import { STOCK_CHANGED } from "../../components/LowStockAlert";
import {
  addIngredient, getIngredients, logWastage, restockIngredient, updateIngredient,
} from "../../services/kitchenApi";
import { useSocketEvent, useSocketReconnect } from "../../hooks/useSocket";

const UNITS = [
  { value: "g", label: "Grams (g)" },
  { value: "pcs", label: "Pieces (pcs)" },
  { value: "ml", label: "Millilitres (ml)" },
];
const EMPTY_FORM = { name: "", unit: "g", stock_qty: "", low_stock_threshold: "", cost_per_unit: "" };

const qty = (n) => Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
const cost = (n) => "Rs. " + Number(n).toFixed(2); // costs like Rs. 0.30 per gram need decimals
const stockState = (i) => (Number(i.stock_qty) <= 0 ? "out" : i.is_low ? "low" : "ok");
const isNonNeg = (v) => v !== "" && Number.isFinite(Number(v)) && Number(v) >= 0;

export default function Inventory() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modal, setModal] = useState(null); // "add" | "edit" | "restock" | "wastage"
  const [target, setTarget] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [amount, setAmount] = useState("");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setError("");
      setItems(await getIngredients());
    } catch (e) {
      setError(e.message || "Could not load ingredients.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Orders and other staff change stock too: reload when the server says so.
  useSocketEvent("low-stock", load);
  useSocketEvent("new-order", load);
  useSocketReconnect(load);

  const close = () => {
    setModal(null);
    setTarget(null);
    setErrors({});
  };

  const open = (type, item = null) => {
    setTarget(item);
    setErrors({});
    setAmount("");
    setForm(
      item
        ? { name: item.name, unit: item.unit, stock_qty: "", low_stock_threshold: String(item.low_stock_threshold), cost_per_unit: String(item.cost_per_unit) }
        : EMPTY_FORM
    );
    setModal(type);
  };

  const afterChange = async (message) => {
    toast.success(message);
    close();
    await load();
    window.dispatchEvent(new Event(STOCK_CHANGED)); // refresh the low-stock banner
  };

  // ---- add / edit ----
  async function submitForm(e) {
    e.preventDefault();
    const next = {};
    if (!form.name.trim()) next.name = "Enter a name.";
    if (modal === "add" && form.stock_qty !== "" && !isNonNeg(form.stock_qty)) next.stock_qty = "Zero or more.";
    if (!isNonNeg(form.low_stock_threshold)) next.low_stock_threshold = "Zero or more.";
    if (!isNonNeg(form.cost_per_unit)) next.cost_per_unit = "Zero or more.";
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      const body = {
        name: form.name.trim(),
        unit: form.unit,
        low_stock_threshold: Number(form.low_stock_threshold),
        cost_per_unit: Number(form.cost_per_unit),
      };
      if (modal === "add") {
        await addIngredient({ ...body, stock_qty: form.stock_qty === "" ? 0 : Number(form.stock_qty) });
        await afterChange("Ingredient added.");
      } else {
        await updateIngredient(target.id, body);
        await afterChange("Ingredient updated.");
      }
    } catch (err) {
      toast.error(err.message || "Could not save.");
    } finally {
      setSaving(false);
    }
  }

  // ---- restock / wastage ----
  async function submitAmount(e) {
    e.preventDefault();
    if (!(Number(amount) > 0)) {
      setErrors({ amount: "Enter a quantity above 0." });
      return;
    }
    setSaving(true);
    try {
      if (modal === "restock") {
        await restockIngredient(target.id, Number(amount));
        await afterChange(`Added ${qty(amount)} ${target.unit} of ${target.name}.`);
      } else {
        await logWastage(target.id, Number(amount));
        await afterChange(`Removed ${qty(amount)} ${target.unit} of ${target.name}.`);
      }
    } catch (err) {
      setErrors({ amount: err.message || "Could not save." });
    } finally {
      setSaving(false);
    }
  }

  const setField = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const unit = target?.unit;

  const columns = [
    { key: "name", header: "Ingredient", render: (i) => <span className="font-semibold">{i.name}</span> },
    { key: "stock_qty", header: "In stock", align: "right", render: (i) => <span className="tabular">{qty(i.stock_qty)} {i.unit}</span> },
    { key: "low_stock_threshold", header: "Alert at", align: "right", render: (i) => <span className="tabular">{qty(i.low_stock_threshold)} {i.unit}</span> },
    { key: "cost_per_unit", header: "Cost per unit", align: "right", render: (i) => <span className="tabular">{cost(i.cost_per_unit)}</span> },
    { key: "status", header: "Status", render: (i) => <StatusBadge status={stockState(i)} /> },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (i) => (
        <div className="flex flex-wrap justify-end gap-2">
          <Button size="sm" variant="dark" onClick={() => open("restock", i)}>Restock</Button>
          <Button size="sm" variant="outline" onClick={() => open("wastage", i)}>Wastage</Button>
          <Button size="sm" variant="ghost" onClick={() => open("edit", i)}>Edit</Button>
        </div>
      ),
    },
  ];

  return (
    <div className="px-4 py-6">
      <PageHeader
        title="Inventory"
        subtitle="Raw ingredients. Stock drops automatically when orders are placed."
        action={<Button onClick={() => open("add")}><Plus size={18} aria-hidden="true" />Add ingredient</Button>}
      />

      {loading ? (
        <Spinner label="Loading inventory..." />
      ) : error ? (
        <ErrorMessage message={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState icon={Package} title="No ingredients yet" text="Add your first ingredient to start tracking stock." />
      ) : (
        <Table caption="Ingredient stock" columns={columns} rows={items} highlight={(i) => i.is_low} />
      )}

      {/* add / edit */}
      <Modal
        open={modal === "add" || modal === "edit"}
        onClose={close}
        dismissible={!saving}
        title={modal === "add" ? "Add ingredient" : `Edit ${target?.name ?? ""}`}
        description={modal === "edit" ? "To change the amount in stock use Restock or Wastage." : undefined}
        footer={
          <>
            <Button variant="outline" onClick={close} disabled={saving}>Cancel</Button>
            <Button type="submit" form="ingredient-form" loading={saving}>Save</Button>
          </>
        }
      >
        <form id="ingredient-form" onSubmit={submitForm} className="space-y-4" noValidate>
          <Input label="Name" value={form.name} onChange={setField("name")} error={errors.name} data-autofocus />
          <Select label="Unit" value={form.unit} onChange={setField("unit")} options={UNITS} />
          {modal === "add" && (
            <Input label="Starting stock" type="number" inputMode="decimal" min="0" step="any" value={form.stock_qty} onChange={setField("stock_qty")} error={errors.stock_qty} hint="Optional. Leave empty to start at 0." />
          )}
          <Input label="Low stock alert at" type="number" inputMode="decimal" min="0" step="any" value={form.low_stock_threshold} onChange={setField("low_stock_threshold")} error={errors.low_stock_threshold} hint="The kitchen is warned when stock reaches this amount." />
          <Input label="Cost per unit (Rs.)" type="number" inputMode="decimal" min="0" step="any" value={form.cost_per_unit} onChange={setField("cost_per_unit")} error={errors.cost_per_unit} hint="Used to work out the cost of wasted food." />
        </form>
      </Modal>

      {/* restock / wastage */}
      <Modal
        open={modal === "restock" || modal === "wastage"}
        onClose={close}
        dismissible={!saving}
        title={modal === "restock" ? `Restock ${target?.name ?? ""}` : `Log wastage: ${target?.name ?? ""}`}
        description={target ? `Currently ${qty(target.stock_qty)} ${unit} in stock.` : undefined}
        footer={
          <>
            <Button variant="outline" onClick={close} disabled={saving}>Cancel</Button>
            <Button type="submit" form="amount-form" variant={modal === "restock" ? "primary" : "dark"} loading={saving}>
              {modal === "restock" ? "Add stock" : "Remove stock"}
            </Button>
          </>
        }
      >
        <form id="amount-form" onSubmit={submitAmount} noValidate>
          <Input
            label={`Quantity (${unit ?? ""})`}
            type="number" inputMode="decimal" min="0" step="any"
            value={amount} onChange={(e) => setAmount(e.target.value)}
            error={errors.amount}
            hint={modal === "wastage" ? "Spoiled or thrown-away stock. It is removed and recorded as wastage." : undefined}
            data-autofocus
          />
        </form>
      </Modal>
    </div>
  );
}