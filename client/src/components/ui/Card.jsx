import { cx } from "../../utils/cx";

const accents = {
  orange: "border-t-[6px] border-t-accent",
  red: "border-t-[6px] border-t-brand",
  green: "border-t-[6px] border-t-success",
  ink: "border-t-[6px] border-t-ink",
};

// accent: "orange" | "red" | "green" | "ink" (coloured top edge). padding: false for edge-to-edge content (maps, tables).
export default function Card({ as: Tag = "div", accent, padding = true, className, children, ...rest }) {
  return (
    <Tag className={cx("rounded-card bg-white shadow-card", padding && "p-5", accents[accent], className)} {...rest}>
      {children}
    </Tag>
  );
}
