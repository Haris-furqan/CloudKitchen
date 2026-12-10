import { Minus, Plus, Trash2 } from "lucide-react";
import { cx } from "../../utils/cx";

/**
 * - / count / + control for the cart.
 * At the minimum, the minus button turns into a remove button if onRemove is given.
 * name: the item name, so screen readers hear "Decrease Zinger Burger".
 */
export default function QuantityStepper({ value, onChange, onRemove, min = 1, max = 20, name = "item", className }) {
  const atMin = value <= min;
  const btn =
    "flex h-10 w-10 items-center justify-center rounded-full text-ink transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:text-neutral-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/50";
  return (
    <div className={cx("inline-flex items-center rounded-full border-2 border-neutral-300 bg-white", className)}>
      {atMin && onRemove ? (
        <button type="button" className={cx(btn, "text-brand")} onClick={onRemove} aria-label={`Remove ${name}`}>
          <Trash2 size={17} aria-hidden="true" />
        </button>
      ) : (
        <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={atMin} aria-label={`Decrease ${name}`}>
          <Minus size={17} aria-hidden="true" />
        </button>
      )}
      <span className="tabular min-w-[2ch] text-center font-semibold" aria-live="polite">
        {value}
      </span>
      <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={`Increase ${name}`}>
        <Plus size={17} aria-hidden="true" />
      </button>
    </div>
  );
}
