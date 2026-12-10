import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Pencil, Plus } from "lucide-react";
import api from "../../api";
import { Button, ErrorMessage, Input, Modal, PageHeader, Spinner, StatusBadge, Switch, Table, Tabs, buttonClass, useToast } from "../../components/ui";
import { formatMoney } from "../../utils/format";

const EMPTY_FORM = { name: "", category: "", price: "" };

export default function Menu() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [dialog, setDialog] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [switching, setSwitching] = useState(null);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { setItems(await api.get("/api/menu?all=true")); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const categories = useMemo(() => [...new Set(items.map((item) => item.category))].sort(), [items]);
  const tabs = [{ value: "all", label: "All", count: items.length }, ...categories.map((value) => ({ value, label: value, count: items.filter((item) => item.category === value).length }))];
  const shown = items.filter((item) => (category === "all" || item.category === category) && item.name.toLowerCase().includes(search.trim().toLowerCase()));

  const openAdd = () => { setDialog({ mode: "add" }); setForm(EMPTY_FORM); setFormErrors({}); };
  const openEdit = (item) => { setDialog({ mode: "edit", item }); setForm({ name: item.name, category: item.category, price: String(item.price) }); setFormErrors({}); };
  const close = () => { if (!saving) setDialog(null); };

  const submit = async (event) => {
    event.preventDefault();
    const next = {};
    if (form.name.trim().length < 2 || form.name.trim().length > 100) next.name = "Use 2 to 100 characters.";
    if (form.category.trim().length < 2 || form.category.trim().length > 50) next.category = "Use 2 to 50 characters.";
    if (!Number.isFinite(Number(form.price)) || Number(form.price) <= 0) next.price = "Enter a price greater than 0.";
    setFormErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      const body = { name: form.name.trim(), category: form.category.trim(), price: Number(form.price) };
      if (dialog.mode === "add") await api.post("/api/menu", body);
      else await api.patch(`/api/menu/${dialog.item.id}`, body);
      toast.success(dialog.mode === "add" ? "Menu item added" : "Changes saved");
      setDialog(null);
      await load();
    } catch (err) {
      if (err.status === 409) setFormErrors({ name: err.message });
      else setFormErrors({ form: err.message });
    } finally { setSaving(false); }
  };

  const toggle = async (item, nextValue) => {
    setSwitching(item.id);
    setItems((current) => current.map((row) => row.id === item.id ? { ...row, is_available: nextValue } : row));
    try {
      await api.patch(`/api/menu/${item.id}/availability`, { is_available: nextValue });
      toast.success(nextValue ? "Item shown on menu" : "Item hidden from menu");
    } catch (err) {
      setItems((current) => current.map((row) => row.id === item.id ? { ...row, is_available: item.is_available } : row));
      toast.error(err.message);
    } finally { setSwitching(null); }
  };

  const columns = [
    { key: "name", header: "Name", render: (item) => <div><p className="font-semibold">{item.name}</p><p className="text-xs text-neutral-600">{item.category}</p></div> },
    { key: "price", header: "Price", align: "right", render: (item) => formatMoney(item.price) },
    { key: "available", header: "On menu", render: (item) => <Switch label={`${item.name} is ${item.is_available ? "on" : "off"} the menu`} hideLabel checked={item.is_available} loading={switching === item.id} onChange={(value) => toggle(item, value)} /> },
    { key: "stock", header: "Stock", render: (item) => <StatusBadge status={item.in_stock ? "ok" : "out"} /> },
    { key: "actions", header: "Actions", render: (item) => <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => openEdit(item)}><Pencil size={15} />Edit</Button><Link className={buttonClass({ variant: "ghost", size: "sm" })} to={`/kitchen/recipes?item=${item.id}`}>Edit recipe</Link></div> },
  ];

  return (
    <div className="px-4 py-6">
      <PageHeader title="Menu" subtitle="Add dishes, update prices and control what customers can order." action={<Button onClick={openAdd}><Plus size={18} />Add item</Button>} />
      <div className="mb-4 grid gap-4 lg:grid-cols-[minmax(240px,1fr)_2fr]"><Input label="Search menu" type="search" placeholder="Search by name" value={search} onChange={(e) => setSearch(e.target.value)} /><div className="self-end"><Tabs label="Filter by category" tabs={tabs} value={category} onChange={setCategory} /></div></div>
      {loading ? <Spinner label="Loading menu..." /> : error ? <ErrorMessage message={error} onRetry={load} /> : <Table caption="CloudKitchen menu items" columns={columns} rows={shown} highlight={(item) => !item.in_stock} empty="No menu items match this filter." />}

      <Modal open={!!dialog} onClose={close} title={dialog?.mode === "add" ? "Add menu item" : "Edit menu item"} description="Customers see these words and prices exactly as entered." dismissible={!saving} footer={<><Button variant="outline" disabled={saving} onClick={close}>Cancel</Button><Button type="submit" form="menu-item-form" loading={saving}>{dialog?.mode === "add" ? "Add item" : "Save changes"}</Button></>}>
        <form id="menu-item-form" className="space-y-4" onSubmit={submit}>
          {formErrors.form && <p role="alert" className="text-sm font-semibold text-brand">{formErrors.form}</p>}
          <Input label="Name" value={form.name} onChange={(e) => setForm((value) => ({ ...value, name: e.target.value }))} error={formErrors.name} data-autofocus />
          <Input label="Category" list="menu-categories" value={form.category} onChange={(e) => setForm((value) => ({ ...value, category: e.target.value }))} error={formErrors.category} />
          <datalist id="menu-categories">{categories.map((value) => <option key={value} value={value} />)}</datalist>
          <Input label="Price (Rs.)" type="number" min="0.01" step="0.01" inputMode="decimal" value={form.price} onChange={(e) => setForm((value) => ({ ...value, price: e.target.value }))} error={formErrors.price} />
        </form>
      </Modal>
    </div>
  );
}
