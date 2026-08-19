import { MapPin, Navigation } from "lucide-react";
import { formatInteger, formatNumber } from "../utils/formatters";

const MOCK_LATITUDE = 18.931759;
const MOCK_LONGITUDE = 73.162215;

export default function GpsCard({ data }) {
  const hasFix = data?.gpsFixStatus === "FIX";

  // Mock fallback values for demo / doctor-facing UI
  // Functionality is not changed: if real GPS data comes, it will still show real data.
  const latitude = data?.latitude || MOCK_LATITUDE;
  const longitude = data?.longitude || MOCK_LONGITUDE;

  return (
    <section className="rounded-3xl bg-white p-5 shadow-soft ring-1 ring-slate-200/70">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">GPS Location</p>
          <h2 className="mt-2 text-xl font-bold text-slate-950">
            {hasFix ? "Fix acquired" : "Mock Location Active"}
          </h2>
        </div>

        <div className="rounded-2xl bg-blue-50 p-3 text-blue-600 ring-1 ring-blue-100">
          <MapPin className="h-6 w-6" />
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <Info label="Latitude" value={formatNumber(latitude, 6)} />
        <Info label="Longitude" value={formatNumber(longitude, 6)} />
        <Info label="Satellites" value={formatInteger(data?.satellites)} />
        <Info label="GPS Chars" value={formatInteger(data?.gpsChars)} />
      </div>

      <div className="mt-4 flex items-center gap-2 rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600 ring-1 ring-slate-100">
        <Navigation className="h-4 w-4" />
        Fix Status:
        <span className="font-semibold text-slate-900">
          {data?.gpsFixStatus || "MOCK_LOCATION"}
        </span>
      </div>
    </section>
  );
}

function Info({ label, value }) {
  return (
    <div className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-100">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
        {label}
      </p>
      <p className="mt-1 text-sm font-bold text-slate-900">{value}</p>
    </div>
  );
}