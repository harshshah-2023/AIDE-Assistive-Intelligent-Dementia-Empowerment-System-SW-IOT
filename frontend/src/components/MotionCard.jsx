import { formatNumber } from "../utils/formatters";

export default function MotionCard({ title, icon: Icon, accent = "blue", values = [] }) {
  const tones = {
    rose: "bg-rose-50 text-rose-600 ring-rose-100",
    blue: "bg-blue-50 text-blue-600 ring-blue-100",
    emerald: "bg-emerald-50 text-emerald-600 ring-emerald-100",
    amber: "bg-amber-50 text-amber-600 ring-amber-100",
  };

  return (
    <section className="rounded-3xl bg-white p-5 shadow-soft ring-1 ring-slate-200/70">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <h2 className="mt-2 text-xl font-bold text-slate-950">Live axis readings</h2>
        </div>

        {Icon && (
          <div className={`rounded-2xl p-3 ring-1 ${tones[accent] || tones.blue}`}>
            <Icon className="h-6 w-6" />
          </div>
        )}
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3">
        {values.map((item) => (
          <div
            key={item.label}
            className="rounded-2xl bg-slate-50 p-3 text-center ring-1 ring-slate-100"
          >
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
              {item.label}
            </p>
            <p className="mt-1 font-mono text-sm font-bold text-slate-900">
              {formatNumber(item.value, 2)}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
