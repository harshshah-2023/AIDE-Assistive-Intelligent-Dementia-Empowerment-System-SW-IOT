import { useState } from "react";
import { BellRing, Cpu, MessageSquareText, Send, ShieldAlert } from "lucide-react";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

export default function OledMessagePanel() {
  const [message, setMessage] = useState("");
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [priority, setPriority] = useState("NORMAL");
  const [duration, setDuration] = useState(10);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(null);

  const maxMessageChars = 60;
  const maxLineChars = 20;

  const buildFinalMessage = () => {
    if (message.trim()) return message.trim();
    return `${line1.trim()} ${line2.trim()}`.trim();
  };

  const handleSendMessage = async (event) => {
    event.preventDefault();
    const finalMessage = buildFinalMessage();

    if (!finalMessage) {
      setStatus({ type: "error", text: "Please enter a message before sending." });
      return;
    }

    if (finalMessage.length > maxMessageChars) {
      setStatus({ type: "error", text: `Message is too long. Maximum ${maxMessageChars} characters allowed.` });
      return;
    }

    const payload = {
      message: finalMessage,
      line1: line1.trim(),
      line2: line2.trim(),
      priority,
      durationSeconds: Number(duration),
      createdAt: new Date().toISOString(),
    };

    try {
      setLoading(true);
      setStatus(null);
      const response = await fetch(`${API_BASE_URL}/api/oled-message`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "Failed to send message to OLED.");

      setStatus({ type: "success", text: "Message sent successfully to ESP32 OLED." });
      setMessage("");
      setLine1("");
      setLine2("");
      setPriority("NORMAL");
      setDuration(10);
    } catch (error) {
      setStatus({ type: "error", text: error.message || "Could not send message. Check backend and API URL." });
    } finally {
      setLoading(false);
    }
  };

  const handleQuickMessage = (text, quickPriority = "NORMAL") => {
    setMessage(text);
    setLine1("");
    setLine2("");
    setPriority(quickPriority);
    setStatus(null);
  };

  const previewLine1 = line1 || message.slice(0, maxLineChars) || "DEMENTIA MONITOR";
  const previewLine2 = line2 || message.slice(maxLineChars, maxLineChars * 2) || "Risk status ready";

  return (
    <section className="overflow-hidden rounded-[2rem] border border-slate-800 bg-slate-950 text-slate-100 shadow-2xl shadow-black/30">
      <div className="border-b border-slate-800 bg-slate-900/70 p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="rounded-2xl bg-cyan-500/10 p-3 text-cyan-200 ring-1 ring-cyan-400/20">
              <Cpu className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-black uppercase tracking-[0.24em] text-slate-500">ESP32 Clinical Command</p>
              <h2 className="mt-1 text-xl font-black text-white">OLED Message Control</h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-400">
                Send short continuous monitoring alerts to the wearable OLED display without changing the backend command API.
              </p>
            </div>
          </div>
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-500/10 px-3 py-1 text-xs font-black uppercase tracking-wide text-cyan-200">
            <span className="h-2 w-2 rounded-full bg-cyan-300" />
            Live Command Channel
          </div>
        </div>
      </div>

      <div className="grid gap-0 xl:grid-cols-[1.1fr_0.9fr]">
        <form onSubmit={handleSendMessage} className="space-y-4 border-b border-slate-800 p-5 xl:border-b-0 xl:border-r">
          <FormBlock label="Single OLED Message" meta={`${message.length}/${maxMessageChars}`}>
            <textarea
              value={message}
              onChange={(event) => { setMessage(event.target.value); setStatus(null); }}
              maxLength={maxMessageChars}
              placeholder="Example: Risk Alert: Check Patient"
              className="min-h-28 w-full resize-none rounded-2xl border border-slate-800 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-400/70 focus:ring-4 focus:ring-cyan-500/10"
            />
          </FormBlock>

          <div className="grid gap-4 md:grid-cols-2">
            <FormBlock label="OLED Line 1" meta={`${line1.length}/${maxLineChars}`}>
              <input
                value={line1}
                onChange={(event) => { setLine1(event.target.value); setStatus(null); }}
                maxLength={maxLineChars}
                placeholder="RISK ALERT"
                className="w-full rounded-2xl border border-slate-800 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-400/70 focus:ring-4 focus:ring-cyan-500/10"
              />
            </FormBlock>

            <FormBlock label="OLED Line 2" meta={`${line2.length}/${maxLineChars}`}>
              <input
                value={line2}
                onChange={(event) => { setLine2(event.target.value); setStatus(null); }}
                maxLength={maxLineChars}
                placeholder="Check patient"
                className="w-full rounded-2xl border border-slate-800 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-400/70 focus:ring-4 focus:ring-cyan-500/10"
              />
            </FormBlock>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <FormBlock label="Priority">
              <select
                value={priority}
                onChange={(event) => setPriority(event.target.value)}
                className="w-full rounded-2xl border border-slate-800 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none transition focus:border-cyan-400/70 focus:ring-4 focus:ring-cyan-500/10"
              >
                <option value="NORMAL">Normal</option>
                <option value="INFO">Info</option>
                <option value="WARNING">Warning</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </FormBlock>

            <FormBlock label="Display Duration">
              <select
                value={duration}
                onChange={(event) => setDuration(event.target.value)}
                className="w-full rounded-2xl border border-slate-800 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none transition focus:border-cyan-400/70 focus:ring-4 focus:ring-cyan-500/10"
              >
                <option value={5}>5 seconds</option>
                <option value={10}>10 seconds</option>
                <option value={20}>20 seconds</option>
                <option value={30}>30 seconds</option>
              </select>
            </FormBlock>
          </div>

          {status && (
            <div className={`rounded-2xl border px-4 py-3 text-sm ${status.type === "success" ? "border-emerald-400/20 bg-emerald-500/10 text-emerald-200" : "border-rose-400/20 bg-rose-500/10 text-rose-200"}`}>
              {status.text}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-cyan-400 px-5 py-3 text-sm font-black text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            {loading ? "Sending Command..." : "Send to OLED"}
          </button>
        </form>

        <div className="space-y-4 p-5">
          <div className="rounded-3xl border border-slate-800 bg-slate-900/40 p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-black text-white">Wearable OLED Preview</h3>
                <p className="text-xs text-slate-500">Approximate 0.96 inch display output</p>
              </div>
              <PriorityPill priority={priority} />
            </div>
            <div className="rounded-[1.75rem] border-4 border-slate-800 bg-black p-4 shadow-inner">
              <div className="rounded-2xl border border-cyan-400/20 bg-slate-950 px-4 py-4 font-mono text-cyan-200">
                <div className="mb-3 flex items-center gap-2 text-[11px] uppercase tracking-wide text-cyan-500">
                  <span className="h-2 w-2 rounded-full bg-cyan-300" /> OLED DISPLAY
                </div>
                <div className="min-h-24 space-y-2 text-sm">
                  <p>{previewLine1}</p>
                  <p>{previewLine2}</p>
                  <p className="pt-2 text-[11px] text-cyan-600">Show: {duration}s</p>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-800 bg-slate-900/40 p-5">
            <div className="mb-4 flex items-center gap-2">
              <BellRing className="h-4 w-4 text-cyan-300" />
              <h3 className="font-black text-white">Continuous Monitoring Alerts</h3>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <QuickButton onClick={() => handleQuickMessage("Risk Alert", "WARNING")} label="Risk Alert" />
              <QuickButton onClick={() => handleQuickMessage("Check BPM", "INFO")} label="Check BPM" />
              <QuickButton onClick={() => handleQuickMessage("Low SpO2 Alert", "CRITICAL")} label="Low SpO2 Alert" />
              <QuickButton onClick={() => handleQuickMessage("GPS Searching", "INFO")} label="GPS Searching" />
              <QuickButton onClick={() => handleQuickMessage("Fall Detected", "CRITICAL")} label="Fall Detected" />
              <QuickButton onClick={() => handleQuickMessage("Device Online", "NORMAL")} label="Device Online" />
            </div>
          </div>

          <div className="flex gap-3 rounded-2xl border border-amber-400/20 bg-amber-500/10 p-4 text-xs leading-5 text-amber-100">
            <ShieldAlert className="h-4 w-4 flex-shrink-0" />
            <p>
              Backend required: <span className="font-mono font-bold">POST /api/oled-message</span> and ESP32 polling: <span className="font-mono font-bold">GET /api/oled-message/latest</span>.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function FormBlock({ label, meta, children }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <label className="text-sm font-bold text-slate-300">{label}</label>
        {meta && <span className="text-xs font-bold text-slate-600">{meta}</span>}
      </div>
      {children}
    </div>
  );
}

function QuickButton({ label, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-2xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-left text-sm font-bold text-slate-300 transition hover:border-cyan-400/50 hover:bg-cyan-500/10 hover:text-cyan-200"
    >
      <span className="inline-flex items-center gap-2"><MessageSquareText className="h-4 w-4" /> {label}</span>
    </button>
  );
}

function PriorityPill({ priority }) {
  const tone =
    priority === "CRITICAL" ? "border-rose-400/20 bg-rose-500/10 text-rose-200" :
    priority === "WARNING" ? "border-amber-400/20 bg-amber-500/10 text-amber-200" :
    priority === "INFO" ? "border-blue-400/20 bg-blue-500/10 text-blue-200" :
    "border-emerald-400/20 bg-emerald-500/10 text-emerald-200";
  return <span className={`rounded-full border px-3 py-1 text-xs font-black uppercase tracking-wide ${tone}`}>{priority}</span>;
}
