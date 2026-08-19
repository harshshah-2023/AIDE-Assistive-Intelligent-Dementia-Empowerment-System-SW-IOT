export default function StatusPill({ online }) {
  return (
    <div className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-black ${online ? "border-emerald-400/20 bg-emerald-500/10 text-emerald-200" : "border-slate-700 bg-slate-900 text-slate-400"}`}>
      <span className={`h-2.5 w-2.5 rounded-full ${online ? "animate-pulse bg-emerald-300" : "bg-slate-500"}`} />
      {online ? "Online" : "Offline"}
    </div>
  );
}
