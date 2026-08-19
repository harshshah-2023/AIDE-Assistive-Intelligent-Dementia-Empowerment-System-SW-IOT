import { useState } from "react";
import { BellRing, Cpu, MessageSquareText, Send } from "lucide-react";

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
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-blue-700">
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Wearable display command</p>
              <h2 className="mt-1 text-xl font-semibold text-slate-950">OLED Message Control</h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">Send short monitoring instructions to the ESP32 OLED display through the same backend command API.</p>
            </div>
          </div>
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            <span className="h-2 w-2 rounded-full bg-blue-600" />
            Live Command Channel
          </span>
        </div>
      </div>

      <div className="grid gap-0 xl:grid-cols-[1.05fr_0.95fr]">
        <form onSubmit={handleSendMessage} className="space-y-4 border-b border-slate-200 p-5 xl:border-b-0 xl:border-r">
          <FormBlock label="Single OLED Message" meta={`${message.length}/${maxMessageChars}`}>
            <textarea
              value={message}
              onChange={(event) => { setMessage(event.target.value); setStatus(null); }}
              maxLength={maxMessageChars}
              placeholder="Example: Risk Alert: Check Patient"
              className="min-h-28 w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
            />
          </FormBlock>

          <div className="grid gap-4 md:grid-cols-2">
            <FormBlock label="OLED Line 1" meta={`${line1.length}/${maxLineChars}`}>
              <input value={line1} onChange={(event) => { setLine1(event.target.value); setStatus(null); }} maxLength={maxLineChars} placeholder="RISK ALERT" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100" />
            </FormBlock>

            <FormBlock label="OLED Line 2" meta={`${line2.length}/${maxLineChars}`}>
              <input value={line2} onChange={(event) => { setLine2(event.target.value); setStatus(null); }} maxLength={maxLineChars} placeholder="Check patient" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100" />
            </FormBlock>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <FormBlock label="Priority">
              <select value={priority} onChange={(event) => setPriority(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-950 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100">
                <option value="NORMAL">Normal</option>
                <option value="INFO">Info</option>
                <option value="WARNING">Warning</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </FormBlock>

            <FormBlock label="Display Duration">
              <select value={duration} onChange={(event) => setDuration(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-950 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100">
                <option value={5}>5 seconds</option>
                <option value={10}>10 seconds</option>
                <option value={20}>20 seconds</option>
                <option value={30}>30 seconds</option>
              </select>
            </FormBlock>
          </div>

          {status && (
            <div className={`rounded-xl border px-4 py-3 text-sm ${status.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-rose-200 bg-rose-50 text-rose-700"}`}>{status.text}</div>
          )}

          <button type="submit" disabled={loading} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60">
            <Send className="h-4 w-4" />
            {loading ? "Sending..." : "Send to OLED"}
          </button>
        </form>

        <div className="space-y-4 p-5">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-slate-950">OLED Preview</h3>
                <p className="text-xs text-slate-500">Approximate 0.96 inch display layout</p>
              </div>
              <PriorityBadge priority={priority} />
            </div>

            <div className="rounded-2xl border border-slate-300 bg-slate-900 p-4 shadow-inner">
              <div className="rounded-xl border border-cyan-500/30 bg-black px-4 py-4 font-mono text-cyan-300">
                <div className="mb-3 flex items-center gap-2 text-[11px] text-cyan-500">
                  <span className="h-2 w-2 rounded-full bg-cyan-400" />
                  OLED DISPLAY
                </div>
                <div className="min-h-24 space-y-2 text-sm">
                  <p>{previewLine1}</p>
                  <p>{previewLine2}</p>
                  <p className="pt-2 text-[11px] text-cyan-600">Show: {duration}s</p>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="mb-4 flex items-center gap-2">
              <BellRing className="h-4 w-4 text-slate-500" />
              <h3 className="font-semibold text-slate-950">Quick Messages</h3>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <QuickButton onClick={() => handleQuickMessage("Patient Alert", "WARNING")}>Patient Alert</QuickButton>
              <QuickButton onClick={() => handleQuickMessage("Check BPM", "INFO")}>Check BPM</QuickButton>
              <QuickButton onClick={() => handleQuickMessage("Low SpO2 Alert", "CRITICAL")}>Low SpO2 Alert</QuickButton>
              <QuickButton onClick={() => handleQuickMessage("GPS Searching", "INFO")}>GPS Searching</QuickButton>
              <QuickButton onClick={() => handleQuickMessage("Fall Detected", "CRITICAL")}>Fall Detected</QuickButton>
              <QuickButton onClick={() => handleQuickMessage("Device Online", "NORMAL")}>Device Online</QuickButton>
            </div>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-800">
            Backend required: <span className="font-mono font-semibold">POST /api/oled-message</span> and ESP32 should read <span className="font-mono font-semibold">GET /api/oled-message/latest</span>.
          </div>
        </div>
      </div>
    </section>
  );
}

function FormBlock({ label, meta, children }) {
  return (
    <label className="block">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-slate-700">{label}</span>
        {meta && <span className="text-xs font-medium text-slate-500">{meta}</span>}
      </div>
      {children}
    </label>
  );
}

function QuickButton({ onClick, children }) {
  return (
    <button type="button" onClick={onClick} className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-left text-sm font-medium text-slate-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-800">
      <span className="inline-flex items-center gap-2"><MessageSquareText className="h-4 w-4" />{children}</span>
    </button>
  );
}

function PriorityBadge({ priority }) {
  const classes = {
    CRITICAL: "border-rose-200 bg-rose-50 text-rose-700",
    WARNING: "border-amber-200 bg-amber-50 text-amber-700",
    INFO: "border-blue-200 bg-blue-50 text-blue-700",
    NORMAL: "border-emerald-200 bg-emerald-50 text-emerald-700",
  };
  return <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${classes[priority] || classes.NORMAL}`}>{priority}</span>;
}
