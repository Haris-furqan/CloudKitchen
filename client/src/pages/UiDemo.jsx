// /ui-demo : every kit component with real CloudKitchen content. Copy patterns from here.
// Dev only: register the route inside `import.meta.env.DEV && ...` in the route map.
import { useState } from "react";
import { ClipboardList, Receipt, ShoppingBag, UtensilsCrossed, Wallet, TrendingDown, Ban } from "lucide-react";
import {
  BottomNav, Button, Card, ConfirmDialog, EmptyState, ErrorMessage, Input, Logo, Modal, NavLinks, OrderStepper,
  PageHeader, QuantityStepper, Select, Skeleton, Spinner, StatCard, StatusBadge, Switch, Table, Tabs, Textarea,
  Ticket, TicketDivider, TicketRow, TopBar, useToast,
} from "../components/ui";
import { formatDateTime, formatMoney, orderNo } from "../utils/format";
import { categoryIcon } from "../utils/categoryIcon";

const MENU = [
  { id: 1, name: "Chicken Karahi", category: "Mains", price: 1850, is_available: true, in_stock: true },
  { id: 3, name: "Zinger Burger", category: "Burgers", price: 650, is_available: true, in_stock: true },
  { id: 8, name: "Fajita Pizza (Medium)", category: "Pizza", price: 1290, is_available: true, in_stock: false },
  { id: 6, name: "Seekh Kabab Roll", category: "Rolls", price: 400, is_available: true, in_stock: true },
  { id: 7, name: "Mint Margarita", category: "Drinks", price: 220, is_available: false, in_stock: true },
];

const HISTORY = [
  { new_status: "placed", changed_at: "2026-12-10T12:04:00Z" },
  { new_status: "accepted", changed_at: "2026-12-10T12:06:00Z" },
  { new_status: "ready", changed_at: "2026-12-10T12:21:00Z" },
  { new_status: "out_for_delivery", changed_at: "2026-12-10T12:25:00Z" },
];

function Section({ title, children }) {
  return (
    <section className="space-y-4">
      <h2 className="border-b-2 border-ink pb-2 text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

// Pattern: a menu card for /menu.
function MenuCard({ item, onAdd }) {
  const Icon = categoryIcon(item.category);
  const out = !item.in_stock;
  return (
    <Card padding={false} className="flex flex-col overflow-hidden">
      <div className={`flex h-28 items-center justify-center ${out ? "bg-neutral-100 text-neutral-400" : "bg-accent-light text-accent-dark"}`}>
        <Icon size={48} strokeWidth={1.6} aria-hidden="true" />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <p className="font-semibold leading-snug">{item.name}</p>
          <p className="text-sm text-neutral-600">{item.category}</p>
        </div>
        <div className="mt-auto flex items-center justify-between gap-2">
          <span className="tabular font-bold">{formatMoney(item.price)}</span>
          {out ? <StatusBadge status="out" /> : <Button size="sm" onClick={() => onAdd(item)}>Add</Button>}
        </div>
      </div>
    </Card>
  );
}

export default function UiDemo() {
  const toast = useToast();
  const [range, setRange] = useState("today");
  const [category, setCategory] = useState("All");
  const [qty, setQty] = useState(2);
  const [available, setAvailable] = useState(true);
  const [modal, setModal] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [cooked, setCooked] = useState("");
  const [busy, setBusy] = useState(false);
  const [stepStatus, setStepStatus] = useState("out_for_delivery");

  const categories = ["All", ...new Set(MENU.map((m) => m.category))];
  const shown = category === "All" ? MENU.filter((m) => m.is_available) : MENU.filter((m) => m.is_available && m.category === category);

  return (
    <div className="min-h-screen pb-24 sm:pb-0">
      <TopBar
        left={<Logo light portal="UI kit v2" />}
        right={<Button size="sm" variant="accent">Log out</Button>}
      >
        <NavLinks
          items={[
            { to: "/ui-demo", label: "Menu", icon: UtensilsCrossed, end: true },
            { to: "/cart", label: "Cart", icon: ShoppingBag, badge: 3 },
            { to: "/orders", label: "My orders", icon: Receipt },
          ]}
          className="hidden sm:flex"
        />
      </TopBar>

      <main className="mx-auto max-w-6xl space-y-12 px-4 py-8">
        <PageHeader title="CloudKitchen UI kit" subtitle="Every component, with the words and numbers the app really uses." />

        <Section title="Colours">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {[
              ["brand", "bg-brand", "text-white", "#D62828"],
              ["accent", "bg-accent", "text-ink", "#F77F00"],
              ["accent-dark", "bg-accent-dark", "text-white", "#A85400"],
              ["ink", "bg-ink", "text-white", "#111111"],
              ["cream", "bg-cream border-2 border-line", "text-ink", "#FFF8F3"],
              ["success", "bg-success", "text-white", "#1B7F3B"],
              ["line", "bg-line", "text-ink", "#EADFD6"],
            ].map(([name, bg, fg, hex]) => (
              <div key={name} className={`flex h-24 flex-col justify-end rounded-2xl p-3 ${bg} ${fg}`}>
                <span className="text-sm font-semibold">{name}</span>
                <span className="text-xs opacity-80">{hex}</span>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Buttons">
          <div className="flex flex-wrap items-center gap-3">
            <Button>Place order</Button>
            <Button variant="accent">Mark ready</Button>
            <Button variant="dark">Accept</Button>
            <Button variant="outline">View slip</Button>
            <Button variant="danger">Cancel order</Button>
            <Button variant="ghost">Clear cart</Button>
            <Button loading>Placing order</Button>
            <Button disabled>Out of stock</Button>
            <Button size="sm">Add</Button>
          </div>
          <div className="max-w-sm">
            <Button size="lg" block>Mark delivered</Button>
          </div>
        </Section>

        <Section title="Status badges">
          <div className="flex flex-wrap gap-2">
            {["placed", "accepted", "ready", "out_for_delivery", "delivered", "completed", "cancelled", "rejected"].map((s) => (
              <StatusBadge key={s} status={s} />
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {["pending", "paid", "ok", "low", "out"].map((s) => (
              <StatusBadge key={s} status={s} />
            ))}
          </div>
        </Section>

        <Section title="Order tracking (customer order page)">
          <Tabs
            label="Preview status"
            value={stepStatus}
            onChange={setStepStatus}
            tabs={["placed", "accepted", "ready", "out_for_delivery", "delivered", "cancelled"].map((s) => ({ value: s, label: s.replaceAll("_", " ") }))}
          />
          <Card>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xl font-bold">Order {orderNo(42)}</p>
              <StatusBadge status={stepStatus} />
            </div>
            <OrderStepper
              status={stepStatus}
              history={stepStatus === "cancelled" ? HISTORY.slice(0, 2).concat({ new_status: "cancelled", changed_at: "2026-12-10T12:15:00Z" }) : HISTORY.filter((h, i) => i <= Math.max(0, ["placed", "accepted", "ready", "out_for_delivery"].indexOf(stepStatus)))}
              reason={stepStatus === "cancelled" ? "Customer not reachable" : undefined}
            />
          </Card>
        </Section>

        <Section title="Menu cards and category tabs (/menu)">
          <Tabs label="Menu categories" value={category} onChange={setCategory} tabs={categories.map((c) => ({ value: c, label: c }))} />
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {shown.map((m) => (
              <MenuCard key={m.id} item={m} onAdd={(i) => toast.success(`${i.name} added to cart`)} />
            ))}
          </div>
        </Section>

        <Section title="Cart row (/cart)">
          <Card className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-semibold">Zinger Burger</p>
              <p className="tabular text-sm text-neutral-600">{formatMoney(650)} each</p>
            </div>
            <div className="flex items-center gap-4">
              <QuantityStepper name="Zinger Burger" value={qty} onChange={setQty} onRemove={() => toast.info("Zinger Burger removed")} />
              <span className="tabular w-24 text-right font-bold">{formatMoney(650 * qty)}</span>
            </div>
          </Card>
        </Section>

        <Section title="Forms">
          <Card className="grid max-w-2xl gap-4 sm:grid-cols-2">
            <Input label="Phone number" type="tel" inputMode="numeric" placeholder="03001234567" hint="11 digits, starting with 03" />
            <Input label="Password" type="password" error="Password must be at least 6 characters" />
            <Select label="Category" options={[{ value: "Burgers", label: "Burgers" }, { value: "Mains", label: "Mains" }]} />
            <Input label="Price (Rs.)" type="number" min="1" defaultValue="650" />
            <Textarea className="sm:col-span-2" label="Delivery address" placeholder="House, street, sector, landmark" />
            <Switch label={available ? "Shown on the menu" : "Hidden from the menu"} checked={available} onChange={setAvailable} />
          </Card>
        </Section>

        <Section title="Revenue cards (/kitchen/revenue)">
          <Tabs label="Date range" value={range} onChange={setRange} tabs={[{ value: "today", label: "Today" }, { value: "week", label: "Last 7 days" }, { value: "month", label: "Last 30 days" }]} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Revenue" value={formatMoney(48250)} note="31 delivered orders" tone="success" icon={Wallet} />
            <StatCard label="Pending bill" value={formatMoney(3700)} note="Cash not collected yet, 2 orders" tone="accent" icon={Receipt} />
            <StatCard label="Wastage loss" value={formatMoney(1120)} note="Ingredients cooked but not sold" tone="brand" icon={TrendingDown} />
            <StatCard label="Cancelled or rejected" value="4" note="3 cancelled, 1 rejected" icon={Ban} />
          </div>
        </Section>

        <Section title="Table (menu management, pending bill)">
          <Table
            caption="Menu items"
            columns={[
              { key: "name", header: "Item" },
              { key: "category", header: "Category" },
              { key: "price", header: "Price", align: "right", render: (r) => <span className="tabular">{formatMoney(r.price)}</span> },
              { key: "is_available", header: "On menu", render: (r) => <Switch hideLabel label={`Show ${r.name} on the menu`} checked={r.is_available} onChange={() => toast.info("Saved")} /> },
              { key: "edit", header: "", align: "right", render: () => <Button size="sm" variant="outline">Edit</Button> },
            ]}
            rows={MENU}
            highlight={(r) => !r.in_stock}
          />
        </Section>

        <Section title="Payment slip (/orders/:id/slip)">
          <div className="max-w-md">
            <Ticket>
              <div className="text-center">
                <Logo className="justify-center" />
                <p className="mt-2 text-sm text-neutral-600">F-7 Markaz, Islamabad</p>
              </div>
              <TicketDivider />
              <TicketRow label="Order" value={orderNo(42)} strong />
              <TicketRow label="Date" value={formatDateTime("2026-12-10T12:04:00Z")} muted />
              <TicketRow label="Customer" value="Customer One" muted />
              <TicketDivider />
              <TicketRow label="Zinger Burger x 2" value={formatMoney(1300)} />
              <TicketRow label="Fries x 1" value={formatMoney(250)} />
              <TicketDivider />
              <TicketRow label="Total" value={formatMoney(1550)} strong />
              <div className="mt-2 flex items-center justify-between">
                <span className="text-sm text-neutral-600">Cash on delivery</span>
                <StatusBadge status="pending" />
              </div>
            </Ticket>
          </div>
        </Section>

        <Section title="Dialogs and toasts">
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={() => setModal(true)}>Add menu item</Button>
            <Button variant="danger" onClick={() => setConfirm(true)}>Cancel order</Button>
            <Button variant="dark" onClick={() => toast.success("Order placed")}>Success toast</Button>
            <Button variant="dark" onClick={() => toast.error("Zinger Burger just ran out. Remove it to continue.")}>Error toast</Button>
            <Button variant="dark" onClick={() => toast.info("Order #0042 is out for delivery")}>Info toast</Button>
          </div>
          <Modal
            open={modal}
            onClose={() => setModal(false)}
            title="Add menu item"
            footer={
              <>
                <Button variant="outline" onClick={() => setModal(false)}>Cancel</Button>
                <Button onClick={() => { setModal(false); toast.success("Menu item added"); }}>Add item</Button>
              </>
            }
          >
            <div className="space-y-4">
              <Input label="Name" data-autofocus placeholder="Zinger Burger" />
              <Input label="Price (Rs.)" type="number" min="1" />
            </div>
          </Modal>
          <ConfirmDialog
            open={confirm}
            onClose={() => setConfirm(false)}
            title={`Cancel order ${orderNo(42)}?`}
            message="The customer is told straight away. This cannot be undone."
            confirmLabel="Cancel order"
            cancelLabel="Keep order"
            loading={busy}
            confirmDisabled={!cooked}
            onConfirm={() => {
              setBusy(true);
              setTimeout(() => { setBusy(false); setConfirm(false); toast.success(`Order ${orderNo(42)} cancelled`); }, 900);
            }}
          >
            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold">Was the food already cooked?</legend>
              {[["no", "No, put the ingredients back in stock"], ["yes", "Yes, record it as wastage"]].map(([v, text]) => (
                <label key={v} className="flex cursor-pointer items-center gap-3 rounded-field border-2 border-neutral-300 px-3 py-2.5 has-[:checked]:border-ink">
                  <input type="radio" name="cooked" value={v} checked={cooked === v} onChange={() => setCooked(v)} className="accent-brand" />
                  <span className="text-sm">{text}</span>
                </label>
              ))}
            </fieldset>
          </ConfirmDialog>
        </Section>

        <Section title="Loading, empty and error">
          <div className="grid items-start gap-4 md:grid-cols-3">
            <Card><Spinner label="Loading orders..." /><div className="space-y-2"><Skeleton className="h-5 w-2/3" /><Skeleton className="h-5 w-1/2" /></div></Card>
            <EmptyState icon={ClipboardList} title="No orders yet" text="Your orders show up here after you check out." action={<Button size="sm">Browse the menu</Button>} />
            <ErrorMessage message="Could not load your orders." onRetry={() => toast.info("Retrying")} />
          </div>
        </Section>
      </main>

      <BottomNav
        items={[
          { to: "/ui-demo", label: "Menu", icon: UtensilsCrossed, end: true },
          { to: "/cart", label: "Cart", icon: ShoppingBag, badge: 3 },
          { to: "/orders", label: "Orders", icon: Receipt },
        ]}
      />
    </div>
  );
}
