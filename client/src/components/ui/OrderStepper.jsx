import { Check, X } from "lucide-react";
import { cx } from "../../utils/cx";
import { formatTime } from "../../utils/format";
import { ORDER_FLOW, STATUS_HINTS, statusLabel } from "../../utils/orderStatus";

/**
 * Live order progress for the customer's order page.
 *   status:  current order status
 *   history: optional [{ new_status, changed_at }] from order_status_history, to show the time of each step
 *   reason:  optional cancel_reason, shown when the order was cancelled
 *
 * Vertical on phones, horizontal from the sm breakpoint. Done steps are black with a tick,
 * the current step is red, later steps are hollow. Cancelled and rejected orders keep the
 * steps they reached and end in a red stop marker.
 */
export default function OrderStepper({ status, history = [], reason, className }) {
  const stopped = status === "cancelled" || status === "rejected";
  const timeOf = (s) => {
    const h = [...history].reverse().find((x) => x.new_status === s);
    return h ? formatTime(h.changed_at) : null;
  };

  // How far the order got on the normal path.
  let reached = ORDER_FLOW.indexOf(status);
  if (stopped) {
    reached = -1;
    for (const h of history) reached = Math.max(reached, ORDER_FLOW.indexOf(h.new_status));
    if (reached < 0) reached = 0; // every order starts as placed
  }

  const steps = ORDER_FLOW.map((s, i) => ({
    key: s,
    label: statusLabel(s),
    time: timeOf(s),
    state: stopped ? (i <= reached ? "done" : "skipped") : i < reached ? "done" : i === reached ? (s === "completed" ? "done" : "current") : "todo",
  }));
  // A stopped order: cut the line after the last step it reached and add the stop marker.
  const shown = stopped ? [...steps.slice(0, reached + 1), { key: status, label: statusLabel(status), time: timeOf(status), state: "stopped" }] : steps;

  return (
    <div className={className}>
      <ol className="flex flex-col gap-0 sm:flex-row sm:items-start">
        {shown.map((s, i) => {
          const last = i === shown.length - 1;
          return (
            <li key={s.key} className="relative flex gap-3 pb-6 last:pb-0 sm:flex-1 sm:flex-col sm:items-center sm:gap-2 sm:pb-0 sm:text-center" aria-current={s.state === "current" ? "step" : undefined}>
              {!last && (
                <span
                  aria-hidden="true"
                  className={cx(
                    "absolute left-[15px] top-8 h-[calc(100%-2rem)] w-[3px] sm:left-[calc(50%+16px)] sm:top-[14.5px] sm:h-[3px] sm:w-[calc(100%-32px)]",
                    s.state === "done" ? "bg-ink" : "bg-neutral-200"
                  )}
                />
              )}
              <Dot state={s.state} />
              <div className="min-w-0 pt-1 sm:pt-0">
                <p className={cx("text-sm font-semibold leading-tight", s.state === "todo" && "text-neutral-500", s.state === "stopped" && "text-brand")}>{s.label}</p>
                {s.time && <p className="tabular mt-0.5 text-xs text-neutral-600">{s.time}</p>}
              </div>
            </li>
          );
        })}
      </ol>
      <p className={cx("mt-5 rounded-field px-4 py-3 text-sm font-medium", stopped ? "bg-brand-light text-brand" : "bg-accent-light text-ink")} role="status">
        {STATUS_HINTS[status]}
        {stopped && reason ? ` Reason: ${reason}` : ""}
      </p>
    </div>
  );
}

function Dot({ state }) {
  const base = "relative z-[1] flex h-8 w-8 shrink-0 items-center justify-center rounded-full";
  if (state === "done") return <span className={cx(base, "bg-ink text-white")}><Check size={16} strokeWidth={3} aria-hidden="true" /></span>;
  if (state === "stopped") return <span className={cx(base, "bg-brand text-white")}><X size={16} strokeWidth={3} aria-hidden="true" /></span>;
  if (state === "current")
    return (
      <span className={cx(base, "bg-brand")}>
        <span aria-hidden="true" className="absolute inset-0 animate-ping rounded-full bg-brand/40 motion-reduce:hidden" />
        <span className="h-2.5 w-2.5 rounded-full bg-white" aria-hidden="true" />
      </span>
    );
  return <span className={cx(base, "border-[3px] border-neutral-200 bg-white")} aria-hidden="true" />;
}
