import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import { HistoryIcon, Trash2 } from "lucide-react";
import { formatInteger, formatNumber, formatTime } from "../utils/formatters";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";
const MAX_HISTORY = 50;

export default function PatientHistory() {
  const [history, setHistory] = useState([]);

  useEffect(() => {
    const socket = io(API_BASE_URL, {
      transports: ["websocket", "polling"],
    });

    socket.on("sensor:data", (reading) => {
      setHistory((prev) => [reading, ...prev].slice(0, MAX_HISTORY));
    });

    return () => socket.disconnect();
  }, []);

  const clear = () => setHistory([]);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-4 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-blue-700">
            <HistoryIcon className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
              Session log
            </p>
            <h2 className="mt-1 text-xl font-semibold text-slate-950">
              Patient Telemetry History
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Last {MAX_HISTORY} packets received this session, newest first.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={clear}
          disabled={history.length === 0}
          className="inline-flex w-fit items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Trash2 className="h-4 w-4" />
          Clear
        </button>
      </div>

      {history.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-500">
          No telemetry received yet this session. History accumulates automatically as packets arrive.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] border-collapse text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Heart Rate</th>
                <th className="px-4 py-3">SpO2</th>
                <th className="px-4 py-3">MPU Temp</th>
                <th className="px-4 py-3">GPS Fix</th>
                <th className="px-4 py-3">Satellites</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200">
              {history.map((row, index) => (
                <tr key={`${row.serverReceivedAt || index}-${index}`}>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">
                    {formatTime(row.serverReceivedAt)}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {formatInteger(row.bpm)} BPM
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {formatInteger(row.spo2)}%
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {formatNumber(row.mpuTemp, 1)}°C
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {row.gpsFixStatus || "UNKNOWN"}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {formatInteger(row.satellites)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
