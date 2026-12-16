import { cx } from "../../utils/cx";

/**
 * columns: [{ key, header, render?(row), align?: "right" | "center", className? }]
 * highlight(row): return true to tint the row orange (low stock, unpaid).
 * empty: what to show when rows is empty (defaults to a short sentence).
 * caption: read by screen readers, hidden on screen.
 */
export default function Table({ columns, rows, highlight, rowKey = "id", empty = "Nothing to show.", caption }) {
  const align = (c) => (c.align === "right" ? "text-right" : c.align === "center" ? "text-center" : "text-left");
  return (
    <div className="overflow-x-auto rounded-[20px] bg-white shadow-card">
      <table className="w-full min-w-[520px] text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="bg-ink text-white">
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col" className={cx("px-4 py-3 font-semibold", align(c), c.className)}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-4 py-8 text-center text-neutral-600">
                {empty}
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={row[rowKey]} className={cx("border-b border-neutral-100 last:border-0", highlight && highlight(row) && "bg-accent-light")}>
                {columns.map((c) => (
                  <td key={c.key} className={cx("px-4 py-3 align-middle", align(c), c.className)}>
                    {c.render ? c.render(row) : row[c.key]}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
