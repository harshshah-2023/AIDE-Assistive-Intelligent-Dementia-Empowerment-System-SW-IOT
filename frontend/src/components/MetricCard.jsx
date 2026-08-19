export default function MetricCard({ title, value, unit, icon: Icon, accent = "blue", subtitle }) {
  const palette = {
    rose: "text-rose-700 bg-rose-50 border-rose-100",
    blue: "text-blue-700 bg-blue-50 border-blue-100",
    green: "text-emerald-700 bg-emerald-50 border-emerald-100",
    amber: "text-amber-700 bg-amber-50 border-amber-100",
    purple: "text-violet-700 bg-violet-50 border-violet-100",
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300 hover:shadow-md">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">{title}</p>
          <div className="mt-3 flex items-end gap-2">
            <h2 className="text-4xl font-semibold tracking-tight text-slate-950">{value}</h2>
            {unit && <span className="pb-1.5 text-sm font-semibold text-slate-500">{unit}</span>}
          </div>
          {subtitle && <p className="mt-2 text-sm leading-5 text-slate-500">{subtitle}</p>}
        </div>
        <div className={`rounded-xl border p-3 ${palette[accent] || palette.blue}`}>
          {Icon && <Icon className="h-5 w-5" />}
        </div>
      </div>
    </section>
  );
}
