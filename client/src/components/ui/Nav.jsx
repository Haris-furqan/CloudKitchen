import { NavLink } from "react-router-dom";
import { cx } from "../../utils/cx";

/*
 * Building blocks for the three layouts (CustomerLayout, KitchenLayout, RiderLayout).
 * Layers: the bars sit at z-[1100], above Leaflet maps (controls at 1000) and below modals (2000) and toasts (2100).
 */

// The CloudKitchen mark: a cloud with steam lines, on the red square.
export function Logo({ portal, light = false, className }) {
  return (
    <span className={cx("inline-flex items-center gap-2.5", className)}>
      <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-brand">
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M7 19h10.5a3.5 3.5 0 0 0 .4-6.98A5 5 0 0 0 8.2 10.6 4.2 4.2 0 0 0 7 19Z" fill="#fff" stroke="none" />
          <path d="M10 3.5c-.8.9-.8 1.6 0 2.5M13.5 2.5c-.8.9-.8 1.6 0 2.5" />
        </svg>
      </span>
      <span className="leading-none">
        <span className={cx("block text-[17px] font-bold tracking-tight", light ? "text-white" : "text-ink")}>CloudKitchen</span>
        {portal && <span className={cx("mt-0.5 block text-xs font-medium", light ? "text-white/70" : "text-neutral-600")}>{portal}</span>}
      </span>
    </span>
  );
}

// Small round count, e.g. items in the cart.
export function CountBadge({ count, className }) {
  if (!count) return null;
  return (
    <span className={cx("tabular inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-xs font-bold text-ink", className)}>
      {count > 99 ? "99+" : count}
    </span>
  );
}

// Sticky black bar across the top. Put <Logo light /> on the left and actions on the right.
export function TopBar({ left, right, children }) {
  return (
    <header className="sticky top-0 z-[1100] bg-ink text-white print:hidden">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <div className="min-w-0">{left}</div>
        <div className="flex items-center gap-2">{right}</div>
      </div>
      {children}
    </header>
  );
}

// Horizontal links inside TopBar (scrolls on small screens). items: [{ to, label, icon?, badge?, end? }]
export function NavLinks({ items, className }) {
  return (
    <nav aria-label="Main" className={cx("scrollbar-none mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-3", className)}>
      {items.map((it) => (
        <NavLink
          key={it.to}
          to={it.to}
          end={it.end}
          className={({ isActive }) =>
            cx(
              "inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-sm font-semibold transition",
              "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/50",
              isActive ? "bg-white text-ink" : "text-white/80 hover:bg-white/10 hover:text-white"
            )
          }
        >
          {it.icon && <it.icon size={17} aria-hidden="true" />}
          {it.label}
          <CountBadge count={it.badge} />
        </NavLink>
      ))}
    </nav>
  );
}

// Fixed tab bar on phones (hidden from sm up). Use for Customer and Rider, max 4 items.
// Add pb-24 sm:pb-0 to the page <main> so content is not hidden behind it.
export function BottomNav({ items }) {
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-[1100] border-t border-line bg-white pb-[env(safe-area-inset-bottom)] sm:hidden print:hidden">
      <ul className="grid" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((it) => (
          <li key={it.to}>
            <NavLink
              to={it.to}
              end={it.end}
              className={({ isActive }) =>
                cx("relative flex min-h-[60px] flex-col items-center justify-center gap-1 text-xs font-semibold", isActive ? "text-brand" : "text-neutral-600")
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && <span aria-hidden="true" className="absolute inset-x-6 top-0 h-[3px] rounded-b-full bg-brand" />}
                  <span className="relative">
                    {it.icon && <it.icon size={22} aria-hidden="true" />}
                    <CountBadge count={it.badge} className="absolute -right-3 -top-2" />
                  </span>
                  {it.label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
