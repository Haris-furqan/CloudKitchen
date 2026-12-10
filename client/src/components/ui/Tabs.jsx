import { useRef } from "react";
import { cx } from "../../utils/cx";

/**
 * Segmented tabs: menu categories, Today / Week / Month.
 * tabs: [{ value, label, count? }]   value / onChange(value)   label: what the group is, for screen readers.
 * Scrolls sideways on phones when there are many tabs. Arrow keys move between tabs.
 */
export default function Tabs({ tabs, value, onChange, label, className }) {
  const listRef = useRef(null);

  const onKeyDown = (e) => {
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const i = tabs.findIndex((t) => t.value === value);
    const last = tabs.length - 1;
    const next = e.key === "Home" ? 0 : e.key === "End" ? last : e.key === "ArrowRight" ? (i === last ? 0 : i + 1) : i === 0 ? last : i - 1;
    onChange(tabs[next].value);
    listRef.current?.querySelectorAll('[role="tab"]')[next]?.focus();
  };

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cx("scrollbar-none -mx-1 flex gap-1.5 overflow-x-auto px-1 py-1", className)}
    >
      {tabs.map((t) => {
        const active = t.value === value;
        return (
          <button
            key={t.value}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(t.value)}
            className={cx(
              "inline-flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition",
              "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/50",
              active ? "bg-ink text-white" : "bg-white text-ink shadow-[inset_0_0_0_2px_var(--color-line)] hover:bg-neutral-50"
            )}
          >
            {t.label}
            {t.count != null && (
              <span className={cx("tabular rounded-full px-1.5 text-xs", active ? "bg-white/20" : "bg-neutral-100 text-neutral-600")}>{t.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
