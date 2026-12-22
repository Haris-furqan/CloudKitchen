import { useCallback, useEffect, useState } from "react";
import { Plus, Users } from "lucide-react";
import { Button, EmptyState, ErrorMessage, Input, Modal, PageHeader, Spinner, Table, useToast } from "../../components/ui";
import { formatDate } from "../../utils/format";
import { addStaff, getStaff } from "../../services/kitchenApi";

const EMPTY = { name: "", phone: "", password: "" };
const PHONE = /^03\d{9}$/;

// Same clean-up the server does, so errors show before the request is sent.
const cleanPhone = (p) => {
  let s = String(p).trim().replace(/[\s\-().]/g, "");
  if (s.startsWith("+92")) s = "0" + s.slice(3);
  else if (s.startsWith("0092")) s = "0" + s.slice(4);
  else if (s.startsWith("92") && s.length === 12) s = "0" + s.slice(2);
  return s;
};

export default function Staff() {
  const toast = useToast();
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setError("");
      setStaff(await getStaff());
    } catch (e) {
      setError(e.message || "Could not load staff.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const close = () => {
    setOpen(false);
    setForm(EMPTY);
    setErrors({});
  };

  async function submit(e) {
    e.preventDefault();
    const next = {};
    if (!form.name.trim()) next.name = "Enter a name.";
    if (!PHONE.test(cleanPhone(form.phone))) next.phone = "Use a phone number like 03001234567.";
    if (form.password.length < 6) next.password = "At least 6 characters.";
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      await addStaff({ name: form.name.trim(), phone: cleanPhone(form.phone), password: form.password });
      toast.success("Staff account created.");
      close();
      await load();
    } catch (err) {
      // e.g. "A user with this phone number already exists"
      setErrors({ phone: err.message || "Could not create the account." });
    } finally {
      setSaving(false);
    }
  }

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const columns = [
    { key: "name", header: "Name", render: (s) => <span className="font-semibold">{s.name}</span> },
    { key: "phone", header: "Phone", render: (s) => <span className="tabular">{s.phone}</span> },
    { key: "created_at", header: "Added", render: (s) => (s.created_at ? formatDate(s.created_at) : "-") },
  ];

  return (
    <div className="px-4 py-6">
      <PageHeader
        title="Staff"
        subtitle="People who can log in to the kitchen."
        action={<Button onClick={() => setOpen(true)}><Plus size={18} aria-hidden="true" />Add staff</Button>}
      />

      {loading ? (
        <Spinner label="Loading staff..." />
      ) : error ? (
        <ErrorMessage message={error} onRetry={load} />
      ) : staff.length === 0 ? (
        <EmptyState icon={Users} title="No staff yet" />
      ) : (
        <Table caption="Staff accounts" columns={columns} rows={staff} />
      )}

      <Modal
        open={open}
        onClose={close}
        dismissible={!saving}
        title="Add staff member"
        description="They log in with their phone number and this password."
        footer={
          <>
            <Button variant="outline" onClick={close} disabled={saving}>Cancel</Button>
            <Button type="submit" form="staff-form" loading={saving}>Create account</Button>
          </>
        }
      >
        <form id="staff-form" onSubmit={submit} className="space-y-4" noValidate>
          <Input label="Name" value={form.name} onChange={set("name")} error={errors.name} data-autofocus />
          <Input label="Phone number" type="tel" inputMode="tel" value={form.phone} onChange={set("phone")} error={errors.phone} />
          <Input label="Password" type="password" autoComplete="new-password" value={form.password} onChange={set("password")} error={errors.password} />
        </form>
      </Modal>
    </div>
  );
}