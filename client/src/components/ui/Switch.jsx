import { cx } from "../../utils/cx";

/**
 * On/off switch: menu item availability, rider online.
 * label is always required (screen readers read it); hideLabel shows only the switch.
 * onChange receives the new value. Pass loading while the request runs.
 */
export default function Switch({ checked, onChange, label, hideLabel = false, disabled = false, loading = false, className }) {
  return (
    <label className={cx("inline-flex cursor-pointer items-center gap-3", (disabled || loading) && "cursor-not-allowed opacity-60", className)}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={hideLabel ? label : undefined}
        aria-busy={loading || undefined}
        disabled={disabled || loading}
        onClick={() => onChange(!checked)}
        className={cx(
          "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors",
          "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/50",
          checked ? "bg-success" : "bg-neutral-300"
        )}
      >
        <span
          aria-hidden="true"
          className={cx(
            "inline-block h-5 w-5 rounded-full bg-white shadow transition-transform motion-reduce:transition-none",
            checked ? "translate-x-6" : "translate-x-1"
          )}
        />
      </button>
      {!hideLabel && <span className="text-sm font-semibold">{label}</span>}
    </label>
  );
}
