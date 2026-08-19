import { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Brain,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Heart,
  Loader2,
  Pill,
  RotateCcw,
  User,
} from "lucide-react";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

const SECTIONS = [
  {
    id: "demographics",
    title: "Demographics",
    eyebrow: "Patient baseline",
    icon: User,
    fields: [
      { key: "Age", label: "Age", type: "number", min: 18, max: 120, step: 1, placeholder: "e.g. 72", hint: "Patient age in years" },
      { key: "Gender", label: "Gender", type: "select", options: [{ v: 0, l: "Female" }, { v: 1, l: "Male" }] },
      { key: "Ethnicity", label: "Ethnicity", type: "select", options: [{ v: 0, l: "Caucasian" }, { v: 1, l: "African American" }, { v: 2, l: "Asian" }, { v: 3, l: "Other" }] },
      { key: "EducationLevel", label: "Education Level", type: "select", options: [{ v: 0, l: "None" }, { v: 1, l: "High School" }, { v: 2, l: "Bachelor's" }, { v: 3, l: "Higher" }] },
      { key: "BMI", label: "BMI", type: "number", min: 10, max: 60, step: 0.1, placeholder: "e.g. 26.5", hint: "Body Mass Index" },
    ],
  },
  {
    id: "lifestyle",
    title: "Lifestyle",
    eyebrow: "Daily pattern inputs",
    icon: Activity,
    fields: [
      { key: "Smoking", label: "Smoking", type: "binary" },
      { key: "AlcoholConsumption", label: "Alcohol Consumption", type: "scale01", hint: "0 = none, 1 = heavy" },
      { key: "PhysicalActivity", label: "Physical Activity", type: "scale01", hint: "0 = none, 1 = high" },
      { key: "DietQuality", label: "Diet Quality", type: "scale01", hint: "0 = poor, 1 = excellent" },
      { key: "SleepQuality", label: "Sleep Quality", type: "scale01", hint: "0 = poor, 1 = excellent" },
    ],
  },
  {
    id: "medicalhistory",
    title: "Medical History",
    eyebrow: "Known risk factors",
    icon: Heart,
    fields: [
      { key: "FamilyHistoryAlzheimers", label: "Family History of Alzheimer's", type: "binary" },
      { key: "CardiovascularDisease", label: "Cardiovascular Disease", type: "binary" },
      { key: "Diabetes", label: "Diabetes", type: "binary" },
      { key: "Depression", label: "Depression", type: "binary" },
      { key: "HeadInjury", label: "Head Injury", type: "binary" },
      { key: "Hypertension", label: "Hypertension", type: "binary" },
    ],
  },
  {
    id: "vitals",
    title: "Vitals & Labs",
    eyebrow: "Clinical measurements",
    icon: Pill,
    fields: [
      { key: "SystolicBP", label: "Systolic BP", type: "number", min: 70, max: 250, step: 1, placeholder: "e.g. 130", hint: "mmHg" },
      { key: "DiastolicBP", label: "Diastolic BP", type: "number", min: 40, max: 150, step: 1, placeholder: "e.g. 80", hint: "mmHg" },
      { key: "CholesterolTotal", label: "Total Cholesterol", type: "number", min: 100, max: 400, step: 1, placeholder: "e.g. 200", hint: "mg/dL" },
      { key: "CholesterolLDL", label: "LDL Cholesterol", type: "number", min: 50, max: 300, step: 1, placeholder: "e.g. 120", hint: "mg/dL" },
      { key: "CholesterolHDL", label: "HDL Cholesterol", type: "number", min: 20, max: 150, step: 1, placeholder: "e.g. 55", hint: "mg/dL" },
      { key: "CholesterolTriglycerides", label: "Triglycerides", type: "number", min: 50, max: 600, step: 1, placeholder: "e.g. 150", hint: "mg/dL" },
    ],
  },
  {
    id: "cognitive",
    title: "Cognitive & Functional",
    eyebrow: "Behaviour and ADL",
    icon: Brain,
    fields: [
      { key: "MMSE", label: "MMSE Score", type: "number", min: 0, max: 30, step: 1, placeholder: "0–30", hint: "Mini-Mental State Exam (24–30 = normal)" },
      { key: "FunctionalAssessment", label: "Functional Assessment", type: "scale01", hint: "0 = impaired, 1 = independent" },
      { key: "ADL", label: "Activities of Daily Life (ADL)", type: "scale01", hint: "0 = dependent, 1 = fully independent" },
      { key: "MemoryComplaints", label: "Memory Complaints", type: "binary" },
      { key: "BehavioralProblems", label: "Behavioral Problems", type: "binary" },
      { key: "Confusion", label: "Confusion", type: "binary" },
      { key: "Disorientation", label: "Disorientation", type: "binary" },
      { key: "PersonalityChanges", label: "Personality Changes", type: "binary" },
      { key: "DifficultyCompletingTasks", label: "Difficulty Completing Tasks", type: "binary" },
      { key: "Forgetfulness", label: "Forgetfulness", type: "binary" },
    ],
  },
];

function defaultFormData() {
  const d = {};
  SECTIONS.forEach((s) =>
    s.fields.forEach((f) => {
      if (f.type === "binary") d[f.key] = 0;
      else if (f.type === "scale01") d[f.key] = "";
      else if (f.type === "select") d[f.key] = f.options[0].v;
      else d[f.key] = "";
    })
  );
  return d;
}

function BinaryToggle({ value, onChange }) {
  return (
    <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
      {[{ v: 0, l: "No" }, { v: 1, l: "Yes" }].map((opt) => (
        <button
          key={opt.v}
          type="button"
          onClick={() => onChange(opt.v)}
          className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
            value === opt.v
              ? "bg-white text-blue-700 shadow-sm ring-1 ring-slate-200"
              : "text-slate-600 hover:bg-white hover:text-slate-950"
          }`}
        >
          {opt.l}
        </button>
      ))}
    </div>
  );
}

function Scale01Input({ value, onChange, hint }) {
  return (
    <div>
      <input
        type="number"
        min="0"
        max="1"
        step="0.01"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="0.00 – 1.00"
        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
      />
      {hint && <p className="mt-1 text-xs leading-5 text-slate-500">{hint}</p>}
    </div>
  );
}

function FieldInput({ field, value, onChange }) {
  const inputBase = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100";

  if (field.type === "binary") return <BinaryToggle value={value} onChange={onChange} />;
  if (field.type === "scale01") return <Scale01Input value={value} onChange={onChange} hint={field.hint} />;
  if (field.type === "select") {
    return (
      <select value={value} onChange={(e) => onChange(Number(e.target.value))} className={inputBase}>
        {field.options.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
      </select>
    );
  }
  return (
    <div>
      <input
        type="number"
        min={field.min}
        max={field.max}
        step={field.step}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={field.placeholder}
        className={inputBase}
      />
      {field.hint && <p className="mt-1 text-xs leading-5 text-slate-500">{field.hint}</p>}
    </div>
  );
}

function ResultCard({ result, onReset }) {
  const positive = result.hasDementia;
  const prob = Number(result.dementiaProb || 0);
  const risk = prob >= 70 ? "High" : prob >= 40 ? "Moderate" : "Low";
  const riskStyle = risk === "High" ? "text-rose-700 bg-rose-50 border-rose-200" : risk === "Moderate" ? "text-amber-700 bg-amber-50 border-amber-200" : "text-emerald-700 bg-emerald-50 border-emerald-200";

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 p-6">
        <div className="flex items-start gap-4">
          <div className={`rounded-xl border p-3 ${positive ? "border-rose-200 bg-rose-50 text-rose-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>
            {positive ? <AlertTriangle className="h-6 w-6" /> : <CheckCircle2 className="h-6 w-6" />}
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Assessment result</p>
            <h2 className="mt-1 text-2xl font-semibold text-slate-950">{positive ? "Dementia risk detected" : "No dementia detected"}</h2>
            <p className="mt-1 text-sm text-slate-500">Confidence: <span className="font-semibold text-slate-900">{Number(result.confidence || 0).toFixed(1)}%</span></p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 p-6 lg:grid-cols-3">
        <Probability label="Dementia probability" value={result.dementiaProb} tone="rose" />
        <Probability label="No dementia probability" value={result.noDementiaProb} tone="emerald" />
        <div className={`rounded-2xl border p-5 ${riskStyle}`}>
          <p className="text-xs font-semibold uppercase tracking-wide opacity-70">Clinical risk band</p>
          <p className="mt-3 text-3xl font-semibold">{risk}</p>
          <p className="mt-2 text-sm opacity-80">This is a screening output and should be reviewed by a qualified clinician.</p>
        </div>
      </div>

      <div className="border-t border-slate-200 p-6">
        <button onClick={onReset} className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800">
          <RotateCcw className="h-4 w-4" />
          New Assessment
        </button>
      </div>
    </section>
  );
}

function Probability({ label, value, tone }) {
  const val = Number(value || 0);
  const color = tone === "rose" ? "bg-rose-600" : "bg-emerald-600";
  const text = tone === "rose" ? "text-rose-700" : "text-emerald-700";
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-3 text-3xl font-semibold ${text}`}>{val.toFixed(1)}%</p>
      <div className="mt-4 h-2 rounded-full bg-slate-200">
        <div className={`h-2 rounded-full ${color}`} style={{ width: `${Math.min(100, Math.max(0, val))}%` }} />
      </div>
    </div>
  );
}

function StepProgress({ current, total }) {
  return (
    <div className="flex items-center gap-2">
      {Array.from({ length: total }).map((_, i) => (
        <div key={i} className={`h-1.5 flex-1 rounded-full ${i <= current ? "bg-blue-600" : "bg-slate-200"}`} />
      ))}
    </div>
  );
}

export default function DementiaAssessment() {
  const [formData, setFormData] = useState(defaultFormData);
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const section = SECTIONS[step];
  const Icon = section.icon;
  const completedCount = useMemo(() => Object.values(formData).filter((v) => v !== "" && v !== null && v !== undefined).length, [formData]);
  const totalCount = useMemo(() => SECTIONS.reduce((sum, s) => sum + s.fields.length, 0), []);

  function update(key, val) {
    setFormData((prev) => ({ ...prev, [key]: val }));
  }

  function isFilled(v) {
    return v !== "" && v !== null && v !== undefined;
  }

  function validate() {
    return section.fields.every((f) => isFilled(formData[f.key]));
  }

  function validateAll() {
    return SECTIONS.every((s) => s.fields.every((f) => isFilled(formData[f.key])));
  }

  async function submit() {
    setLoading(true);
    setError(null);
    const payload = {};
    Object.entries(formData).forEach(([k, v]) => { payload[k] = parseFloat(v); });
    try {
      const res = await fetch(`${API_BASE_URL}/api/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Prediction failed");
      setResult(json);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    setFormData(defaultFormData());
    setStep(0);
    setResult(null);
    setError(null);
  }

  if (result) return <ResultCard result={result} onReset={reset} />;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="grid gap-0 lg:grid-cols-[18rem_1fr]">
        <aside className="border-b border-slate-200 bg-slate-50 p-5 lg:border-b-0 lg:border-r">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Risk assessment</p>
          <h2 className="mt-2 text-xl font-semibold text-slate-950">Continuous dementia screening</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">Complete clinical inputs section by section. The same backend prediction endpoint is used.</p>

          <div className="mt-5 rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold text-slate-500">Fields completed</p>
            <p className="mt-2 text-2xl font-semibold text-slate-950">{completedCount}/{totalCount}</p>
            <StepProgress current={step} total={SECTIONS.length} />
          </div>

          <nav className="mt-5 space-y-2">
            {SECTIONS.map((s, i) => {
              const SIcon = s.icon;
              const active = i === step;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStep(i)}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-left transition ${active ? "border-blue-200 bg-blue-50 text-blue-800" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-950"}`}
                >
                  <SIcon className="h-4 w-4" />
                  <span>
                    <span className="block text-sm font-semibold">{s.title}</span>
                    <span className="block text-xs text-slate-500">{s.eyebrow}</span>
                  </span>
                </button>
              );
            })}
          </nav>
        </aside>

        <main className="p-5">
          <div className="mb-5 flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-blue-700">
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Step {step + 1} of {SECTIONS.length}</p>
                <h3 className="text-xl font-semibold text-slate-950">{section.title}</h3>
              </div>
            </div>
            <span className="w-fit rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600">{section.fields.length} fields</span>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {section.fields.map((field) => (
              <div key={field.key} className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700">{field.label}</label>
                <FieldInput field={field} value={formData[field.key]} onChange={(val) => update(field.key, val)} />
              </div>
            ))}
          </div>

          {error && (
            <div className="mt-5 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              <AlertTriangle className="h-4 w-4" />
              {error}
            </div>
          )}

          <div className="mt-6 flex gap-3 border-t border-slate-200 pt-5">
            {step > 0 && (
              <button onClick={() => setStep((s) => s - 1)} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
                <ChevronLeft className="h-4 w-4" />
                Back
              </button>
            )}

            {step < SECTIONS.length - 1 ? (
              <button onClick={() => setStep((s) => s + 1)} disabled={!validate()} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-40">
                Continue
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <button onClick={submit} disabled={loading || !validateAll()} title={!validateAll() ? "Fill in every section before running the assessment" : undefined} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40">
                {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Analysing…</> : <><Brain className="h-4 w-4" /> Run Assessment</>}
              </button>
            )}
          </div>
        </main>
      </div>
    </section>
  );
}
