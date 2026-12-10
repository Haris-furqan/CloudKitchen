import { cx } from "../../utils/cx";
import { Skeleton } from "./Feedback";

const tones = {
  ink: "border-t-ink",
  brand: "border-t-brand",
  accent: "border-t-accent",
  success: "border-t-success",
};

/**
 * A figure on the revenue page: Revenue, Pending bill, Wastage loss, order counts.
 * value is already formatted (use formatMoney). note explains what the number includes.
 * Pass loading to show a placeholder instead of the number.
 */
export default function StatCard({ label, value, note, tone = "ink", icon: Icon, loading = false, className }) {
  return (
    <div className={cx("rounded-card border-t-[6px] bg-white p-5 shadow-card", tones[tone], className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-neutral-600">{label}</p>
        {Icon && <Icon size={18} aria-hidden="true" className="text-neutral-400" />}
      </div>
      {loading ? <Skeleton className="mt-3 h-8 w-32" /> : <p className="tabular mt-2 text-[28px] font-bold leading-none">{value}</p>}
      {note && <p className="mt-2 text-[13px] text-neutral-600">{note}</p>}
    </div>
  );
}
