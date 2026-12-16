import { useId } from "react";
import { cx } from "../../utils/cx";

const field =
  "mt-1.5 block min-h-[44px] w-full rounded-field border-2 bg-white px-3.5 py-2.5 text-[15px] text-ink placeholder:text-neutral-400 focus:outline-none focus:ring-4 focus:ring-accent/40 disabled:bg-neutral-100 disabled:text-neutral-500";

function Field({ id, label, hint, error, className, children }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-msg`} className="mt-1 text-[13px] font-medium text-brand">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-msg`} className="mt-1 text-[13px] text-neutral-600">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

const describe = (id, hint, error) => ((hint || error) ? `${id}-msg` : undefined);
const border = (error) => (error ? "border-brand" : "border-neutral-300 focus:border-accent");

// label, hint (grey help text), error (red text, red border). Everything else goes to <input>.
export function Input({ label, hint, error, className, ...rest }) {
  const id = useId();
  return (
    <Field id={id} label={label} hint={hint} error={error} className={className}>
      <input id={id} aria-invalid={!!error} aria-describedby={describe(id, hint, error)} className={cx(field, border(error))} {...rest} />
    </Field>
  );
}

export function Textarea({ label, hint, error, className, rows = 3, ...rest }) {
  const id = useId();
  return (
    <Field id={id} label={label} hint={hint} error={error} className={className}>
      <textarea id={id} rows={rows} aria-invalid={!!error} aria-describedby={describe(id, hint, error)} className={cx(field, "resize-y", border(error))} {...rest} />
    </Field>
  );
}

// options: [{ value, label }]
export function Select({ label, hint, error, options = [], className, ...rest }) {
  const id = useId();
  return (
    <Field id={id} label={label} hint={hint} error={error} className={className}>
      <select id={id} aria-invalid={!!error} aria-describedby={describe(id, hint, error)} className={cx(field, border(error))} {...rest}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

export default Input;
