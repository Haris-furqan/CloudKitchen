import { cx } from "../../utils/cx";

const variants = {
  primary: "bg-brand text-white hover:bg-brand-dark",
  accent: "bg-accent text-ink hover:brightness-95",
  dark: "bg-ink text-white hover:bg-neutral-800",
  outline: "border-2 border-ink bg-white text-ink hover:bg-neutral-100",
  danger: "border-2 border-brand bg-white text-brand hover:bg-brand-light",
  ghost: "bg-transparent text-ink hover:bg-ink/5",
};

const sizes = {
  sm: "min-h-[36px] px-4 py-1.5 text-sm",
  md: "min-h-[44px] px-5 py-2.5 text-[15px]",
  lg: "min-h-[52px] px-6 py-3 text-base", // riders' main actions on phones
};

// Use for a react-router <Link> that should look like a button:
//   <Link to="/cart" className={buttonClass({ variant: "outline" })}>View cart</Link>
export function buttonClass({ variant = "primary", size = "md", block = false, disabled = false, className } = {}) {
  return cx(
    "inline-flex select-none items-center justify-center gap-2 rounded-full font-semibold transition",
    "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/50",
    disabled ? "cursor-not-allowed border-transparent bg-neutral-200 text-neutral-500" : variants[variant],
    sizes[size],
    block && "w-full",
    className
  );
}

/**
 * Every button in the app.
 * - type defaults to "button" so buttons inside a <form> never submit by accident. Pass type="submit" for the submit button.
 * - loading keeps the label, adds a spinner and blocks clicks.
 */
export default function Button({
  variant = "primary",
  size = "md",
  loading = false,
  block = false,
  type = "button",
  disabled = false,
  className,
  children,
  ...rest
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass({ variant, size, block, disabled: disabled && !loading, className: cx(loading && "cursor-wait opacity-80", className) })}
      {...rest}
    >
      {loading && (
        <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />
      )}
      {children}
    </button>
  );
}
