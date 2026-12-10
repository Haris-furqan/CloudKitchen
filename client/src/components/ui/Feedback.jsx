import { cx } from "../../utils/cx";

// Loading, empty and error states. Every page that loads data uses these.

export function Spinner({ label = "Loading...", inline = false }) {
  return (
    <div role="status" className={cx("flex items-center gap-3 text-neutral-600", inline ? "" : "justify-center p-8")}>
      <span aria-hidden="true" className="h-6 w-6 animate-spin rounded-full border-4 border-neutral-200 border-t-brand motion-reduce:animate-none" />
      {label}
    </div>
  );
}

// Grey placeholder block while data loads: <Skeleton className="h-6 w-40" />
export function Skeleton({ className }) {
  return <div aria-hidden="true" className={cx("animate-pulse rounded-lg bg-neutral-200/80 motion-reduce:animate-none", className)} />;
}

// title says what is empty, text says what to do, action is an optional button or link.
export function EmptyState({ icon: Icon, title = "Nothing here yet", text, action }) {
  return (
    <div className="rounded-card border-2 border-dashed border-neutral-300 px-6 py-10 text-center">
      {Icon && (
        <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-accent-light text-accent-dark">
          <Icon aria-hidden="true" size={24} />
        </span>
      )}
      <p className="font-semibold">{title}</p>
      {text && <p className="mx-auto mt-1 max-w-sm text-sm text-neutral-600">{text}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorMessage({ message = "Could not load this. Check your connection.", onRetry }) {
  return (
    <div role="alert" className="rounded-card bg-brand-light p-5 text-brand">
      <p className="font-semibold">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="mt-2 text-sm font-semibold underline underline-offset-2">
          Try again
        </button>
      )}
    </div>
  );
}
