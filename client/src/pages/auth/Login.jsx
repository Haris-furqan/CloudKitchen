import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { Button, Card, Input, Logo } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { homeFor } from "../../utils/homeFor";
import { isValidPhone, normalizePhone } from "../../utils/phone";

const demos = [
  ["Rider One", "03000000001"], ["Rider Two", "03000000002"],
  ["Customer One", "03000000003"], ["Customer Two", "03000000004"],
  ["Kitchen Staff", "03000000005"],
];

function destinationFor(role, from) {
  const path = from?.pathname;
  const allowed = role === "staff" ? path?.startsWith("/kitchen/") : role === "rider" ? path?.startsWith("/rider/") : ["/menu", "/cart", "/checkout", "/orders"].some((prefix) => path === prefix || path?.startsWith(`${prefix}/`));
  return allowed ? `${path}${from.search || ""}${from.hash || ""}` : homeFor(role);
}

export default function Login() {
  const { login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    const clean = normalizePhone(phone);
    const nextErrors = {};
    if (!isValidPhone(clean)) nextErrors.phone = "Enter a valid phone number like 03001234567.";
    if (!password) nextErrors.password = "Enter your password.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    setLoading(true);
    try {
      const user = await login(clean, password);
      navigate(destinationFor(user.role, location.state?.from), { replace: true });
    } catch (error) {
      const message = error.status === 404 ? "No account uses this phone number. Create an account first." : error.status === 401 ? "Wrong password. Try again." : error.message;
      setErrors({ form: message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-cream px-4 py-10">
      <Card className="w-full max-w-md" accent="red">
        <div className="mb-6 text-center"><Logo portal="Order, cook and deliver" className="justify-center" /><p className="mt-4 text-sm text-neutral-600">One kitchen, three portals, every order in sync.</p></div>
        <h1 className="text-xl font-bold">Log in</h1>
        {errors.form && <p role="alert" className="mt-3 rounded-field bg-brand-light p-3 text-sm font-semibold text-brand">{errors.form}</p>}
        <form className="mt-4 space-y-4" onSubmit={submit}>
          <Input label="Phone number" type="tel" inputMode="numeric" placeholder="03001234567" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} error={errors.phone} />
          <div>
            <Input label="Password" type={show ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} />
            <Button variant="ghost" size="sm" className="mt-1" onClick={() => setShow((value) => !value)}>{show ? <EyeOff size={17} /> : <Eye size={17} />}{show ? "Hide password" : "Show password"}</Button>
          </div>
          <Button type="submit" loading={loading} block>Log in</Button>
        </form>
        <p className="mt-5 text-center text-sm">No account? <Link className="font-semibold text-brand underline" to="/register">Create one</Link></p>
        {import.meta.env.DEV && <div className="mt-6 border-t border-line pt-4"><p className="text-xs font-semibold uppercase tracking-wide text-neutral-600">Demo accounts</p><div className="mt-2 flex flex-wrap gap-1">{demos.map(([name, number]) => <Button key={number} size="sm" variant="ghost" onClick={() => { setPhone(number); setPassword("password123"); }}>{name}</Button>)}</div></div>}
      </Card>
    </main>
  );
}
