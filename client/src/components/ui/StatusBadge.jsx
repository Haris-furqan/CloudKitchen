import { cx } from "../../utils/cx";
import { statusLabel } from "../../utils/orderStatus";

// One colour per status. Do not invent your own.
const styles = {
  placed: "bg-neutral-200 text-ink",
  accepted: "border-2 border-accent bg-white text-ink",
  ready: "bg-accent text-ink",
  out_for_delivery: "bg-ink text-white",
  delivered: "bg-success text-white",
  completed: "bg-success text-white",
  cancelled: "bg-brand text-white",
  rejected: "bg-brand text-white",
  // payment_status and stock
  pending: "bg-accent text-ink",
  paid: "bg-success text-white",
  ok: "bg-success-light text-success",
  low: "bg-brand text-white",
  out: "bg-neutral-200 text-neutral-600",
};

// status: any order status, a payment_status (pending, paid) or a stock state (ok, low, out).
export default function StatusBadge({ status, label, className }) {
  return (
    <span
      className={cx(
        "inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-[13px] font-semibold leading-none",
        styles[status] || styles.placed,
        className
      )}
    >
      {label ?? statusLabel(status)}
    </span>
  );
}
