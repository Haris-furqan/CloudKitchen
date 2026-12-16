// Top of every page. back: optional element above the title, e.g. <Link to="/orders">All orders</Link>
export default function PageHeader({ title, subtitle, action, back }) {
  return (
    <div className="mb-6">
      {back && <div className="mb-2 text-sm font-semibold text-neutral-600 hover:text-ink print:hidden">{back}</div>}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold leading-tight sm:text-[28px]">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-neutral-600">{subtitle}</p>}
        </div>
        {action && <div className="flex flex-wrap gap-2 print:hidden">{action}</div>}
      </div>
    </div>
  );
}
