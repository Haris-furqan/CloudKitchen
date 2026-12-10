import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bike, ShoppingBag } from "lucide-react";
import { Button, Card, Input, Logo } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { homeFor } from "../../utils/homeFor";
import { isValidPhone, normalizePhone } from "../../utils/phone";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", phone: "", password: "", confirm: "", role: "customer" });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    const cleanPhone = normalizePhone(form.phone);
    const next = {};
    const name = form.name.trim();
    if (name.length < 2 || name.length > 60) next.name = "Use 2 to 60 characters.";
    if (!isValidPhone(cleanPhone)) next.phone = "Enter a valid phone number like 03001234567.";
    if (form.password.length < 6) next.password = "Use at least 6 characters.";
    if (form.confirm !== form.password) next.confirm = "Passwords do not match.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setLoading(true);
    try {
      const user = await register({ name, phone: cleanPhone, password: form.password, role: form.role });
      navigate(homeFor(user.role), { replace: true });
    } catch (error) {
      setErrors(error.status === 409 ? { phone: "This phone number already has an account. Log in instead." } : { form: error.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-cream px-4 py-10">
      <Card className="w-full max-w-lg" accent="orange">
        <div className="mb-6 text-center"><Logo portal="Join CloudKitchen" className="justify-center" /><p className="mt-4 text-sm text-neutral-600">Order food or help deliver it across Islamabad.</p></div>
        <h1 className="text-xl font-bold">Create an account</h1>
        {errors.form && <p role="alert" className="mt-3 rounded-field bg-brand-light p-3 text-sm font-semibold text-brand">{errors.form}</p>}
        <form className="mt-4 space-y-4" onSubmit={submit}>
          <Input label="Name" autoComplete="name" value={form.name} onChange={(e) => set("name", e.target.value)} error={errors.name} />
          <Input label="Phone number" type="tel" inputMode="numeric" placeholder="03001234567" autoComplete="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} error={errors.phone} />
          <div><span className="text-sm font-semibold">I want to</span><div className="mt-2 grid gap-3 sm:grid-cols-2">{[["customer", "Order food", ShoppingBag], ["rider", "Deliver orders", Bike]].map(([value, label, Icon]) => <label key={value} className={`flex min-h-[72px] cursor-pointer items-center gap-3 rounded-card border-2 p-4 ${form.role === value ? "border-brand bg-brand-light" : "border-neutral-300 bg-white"}`}><input type="radio" name="role" value={value} checked={form.role === value} onChange={() => set("role", value)} /><Icon size={22} aria-hidden="true" /><span className="font-semibold">{label}</span></label>)}</div></div>
          <Input label="Password" type="password" autoComplete="new-password" value={form.password} onChange={(e) => set("password", e.target.value)} error={errors.password} />
          <Input label="Confirm password" type="password" autoComplete="new-password" value={form.confirm} onChange={(e) => set("confirm", e.target.value)} error={errors.confirm} />
          <Button type="submit" loading={loading} block>Create account</Button>
        </form>
        <p className="mt-4 text-sm text-neutral-600">Kitchen staff accounts are created by the kitchen manager.</p>
        <p className="mt-4 text-center text-sm">Already registered? <Link className="font-semibold text-brand underline" to="/login">Log in</Link></p>
      </Card>
    </main>
  );
}
