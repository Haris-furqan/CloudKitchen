import { cx } from "../../utils/cx";

/**
 * Kitchen-ticket paper with a torn bottom edge. Use it for the payment slip and the
 * items summary on the order page: it is the one place the app looks like a receipt.
 * The torn edge is removed when printing.
 *
 *   <Ticket>
 *     <TicketRow label="Zinger Burger x 2" value="Rs. 1,300" />
 *     <TicketDivider />
 *     <TicketRow label="Total" value="Rs. 1,550" strong />
 *   </Ticket>
 */
export function Ticket({ className, children }) {
  return (
    <div className={cx("drop-shadow-[0_6px_14px_rgb(17_17_17/0.08)] print:drop-shadow-none", className)}>
      <div className="ticket-edge rounded-t-card bg-white px-5 pt-5 sm:px-6 sm:pt-6 print:rounded-none print:px-0">{children}</div>
    </div>
  );
}

// A dashed line, like the perforation on a till roll.
export function TicketDivider({ className }) {
  return <hr className={cx("my-3 border-0 border-t-2 border-dashed border-neutral-300", className)} />;
}

// label on the left, value on the right. strong for totals. muted for small print.
export function TicketRow({ label, value, strong = false, muted = false, className }) {
  return (
    <div className={cx("flex items-baseline justify-between gap-4 py-1", strong && "text-lg font-bold", muted && "text-sm text-neutral-600", className)}>
      <span className="min-w-0">{label}</span>
      <span className="tabular shrink-0 text-right">{value}</span>
    </div>
  );
}
