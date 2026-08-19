import { useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Brain,
  CheckCircle2,
  ChevronRight,
  CircuitBoard,
  Clock3,
  Compass,
  Cpu,
  Database,
  Gauge,
  HeartPulse,
  HistoryIcon,
  MapPin,
  Radio,
  Server,
  ShieldCheck,
  Stethoscope,
  TerminalSquare,
  Thermometer,
  Timer,
  Usb,
  Waves,
} from "lucide-react";

import MetricCard from "./components/MetricCard";
import GpsCard from "./components/GpsCard";
import MotionCard from "./components/MotionCard";
import DementiaAssessment from "./components/DementiaAssessment";
import OledMessagePanel from "./components/OledMessagePanel";
import PatientHistory from "./components/PatientHistory";
import { formatInteger, formatNumber, formatTime } from "./utils/formatters";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

const OFFLINE_AFTER_MS = 5000;
const GRAVITY = 9.80665;

const MOCK_LATITUDE = 18.931759;
const MOCK_LONGITUDE = 73.162215;

const TABS = [
  { id: "dashboard", label: "Overview", icon: Gauge },
  { id: "signal", label: "Signal Quality", icon: Radio },
  { id: "motion", label: "Mobility", icon: Waves },
  { id: "pipeline", label: "Data Pipeline", icon: Usb },
  { id: "oled", label: "OLED Control", icon: Cpu },
  { id: "history", label: "Patient History", icon: HistoryIcon },
  { id: "dementia", label: "Risk Assessment", icon: Brain },
  { id: "raw", label: "Telemetry Logs", icon: TerminalSquare },
];

function safeNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function magnitude(values) {
  return Math.sqrt(
    values.reduce((sum, value) => sum + safeNumber(value) ** 2, 0)
  );
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function useDerivedTelemetry(data, lastReceivedAt, now, online) {
  return useMemo(() => {
    const accelerationMagnitude = magnitude([data?.ax, data?.ay, data?.az]);
    const gyroscopeMagnitude = magnitude([data?.gx, data?.gy, data?.gz]);
    const gForce = accelerationMagnitude / GRAVITY;

    const postureTiltDeg =
      Math.acos(
        clamp(safeNumber(data?.az) / (accelerationMagnitude || 1), -1, 1)
      ) *
      (180 / Math.PI);

    const gpsHasFix = data?.gpsFixStatus === "FIX";

    const gpsQuality = gpsHasFix
      ? clamp((safeNumber(data?.satellites) / 8) * 100, 15, 100)
      : clamp((safeNumber(data?.gpsChars) / 180) * 100, 0, 45);

    const vitalsQuality =
      safeNumber(data?.bpm) > 0 && safeNumber(data?.spo2) > 0
        ? 100
        : safeNumber(data?.bpm) > 0 || safeNumber(data?.spo2) > 0
        ? 55
        : 20;

    const motionQuality =
      accelerationMagnitude > 0
        ? clamp((accelerationMagnitude / 12) * 100, 20, 100)
        : 0;

    const linkAgeMs = lastReceivedAt ? now - lastReceivedAt : null;

    const linkHealth = online
      ? 100
      : linkAgeMs
      ? clamp(100 - linkAgeMs / 100, 0, 100)
      : 0;

    const packetSource = data?.source || "ESP32_USB_SERIAL";

    const firmwareHealth =
      data?.oledOk && data?.maxOk && data?.mpuOk && data?.gpsOk
        ? "Peripherals nominal"
        : "Peripheral warning";

    const clinicalStatus =
      safeNumber(data?.bpm) > 0 && safeNumber(data?.spo2) > 0
        ? "Vitals acquired"
        : "Awaiting stable vitals";

    return {
      accelerationMagnitude,
      gyroscopeMagnitude,
      gForce,
      postureTiltDeg,
      gpsHasFix,
      gpsQuality,
      vitalsQuality,
      motionQuality,
      linkAgeMs,
      linkHealth,
      packetSource,
      firmwareHealth,
      clinicalStatus,
    };
  }, [data, lastReceivedAt, now, online]);
}

export default function App() {
  const [data, setData] = useState(null);
  const [lastReceivedAt, setLastReceivedAt] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [activeTab, setActiveTab] = useState("dashboard");

  useEffect(() => {
    async function loadLatest() {
      try {
        const response = await fetch(`${API_BASE_URL}/api/latest`);
        const result = await response.json();

        if (result?.data) {
          setData(result.data);
          setLastReceivedAt(Date.now());
        }
      } catch (error) {
        console.error("Could not fetch latest reading", error);
      }
    }

    loadLatest();

    const socket = io(API_BASE_URL, {
      transports: ["websocket", "polling"],
    });

    socket.on("sensor:data", (reading) => {
      setData(reading);
      setLastReceivedAt(Date.now());
    });

    return () => socket.disconnect();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const online = useMemo(() => {
    if (!lastReceivedAt) return false;
    return now - lastReceivedAt <= OFFLINE_AFTER_MS;
  }, [lastReceivedAt, now]);

  const derived = useDerivedTelemetry(data, lastReceivedAt, now, online);
  const currentTab = TABS.find((tab) => tab.id === activeTab) || TABS[0];
  const ActiveIcon = currentTab.icon;

  return (
    <main className="min-h-screen bg-slate-50 text-slate-950">
      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        <aside className="hidden w-72 shrink-0 border-r border-slate-200 bg-white px-4 py-5 lg:block">
          <div className="mb-8 flex items-center gap-3 px-2">
            <div className="grid h-11 w-11 place-items-center rounded-xl bg-blue-700 text-white shadow-sm">
              <Brain className="h-6 w-6" />
            </div>

            <div>
              <h1 className="text-sm font-semibold tracking-wide text-slate-950">
                NeuroCare Clinical
              </h1>
              <p className="text-xs font-medium text-slate-500">
                Doctor monitoring console
              </p>
            </div>
          </div>

          <div className="mb-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                Session
              </p>
              <StatusDot online={online} />
            </div>

            <p className="mt-3 text-2xl font-semibold text-slate-950">
              {online ? "Live" : "Offline"}
            </p>

            <p className="mt-1 text-xs leading-5 text-slate-500">
              Existing ESP32 USB stream through the Node backend bridge.
            </p>
          </div>

          <nav className="space-y-1.5" aria-label="Dashboard sections">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const selected = activeTab === tab.id;

              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`group flex w-full items-center justify-between rounded-xl px-3 py-3 text-left text-sm font-semibold transition ${
                    selected
                      ? "bg-blue-700 text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4 w-4" />
                    {tab.label}
                  </span>

                  <ChevronRight
                    className={`h-4 w-4 transition ${
                      selected ? "opacity-100" : "opacity-0 group-hover:opacity-60"
                    }`}
                  />
                </button>
              );
            })}
          </nav>

          <div className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
              Backend
            </p>

            <p className="mt-2 break-all font-mono text-xs font-semibold text-slate-700">
              {API_BASE_URL}
            </p>
          </div>
        </aside>

        <section className="min-w-0 flex-1 px-4 py-4 sm:px-6 lg:px-8">
          <header className="mb-5 rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-sm sm:px-5">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex items-center gap-4">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-blue-100 bg-blue-50 text-blue-700">
                  <ActiveIcon className="h-6 w-6" />
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                    Clinical telemetry workspace
                  </p>

                  <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
                    Dementia Continuous Monitoring
                  </h2>
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                <TopMetric
                  label="Connection"
                  value={online ? "Online" : "Offline"}
                  icon={ShieldCheck}
                  positive={online}
                />
                <TopMetric
                  label="Last Packet"
                  value={formatTime(data?.serverReceivedAt)}
                  icon={Timer}
                />
                <TopMetric
                  label="Source"
                  value={derived.packetSource}
                  icon={Usb}
                />
                <TopMetric
                  label="Clinical State"
                  value={derived.clinicalStatus}
                  icon={Stethoscope}
                />
              </div>
            </div>

            <div className="mt-4 flex gap-2 overflow-x-auto lg:hidden">
              {TABS.map((tab) => {
                const Icon = tab.icon;

                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                      activeTab === tab.id
                        ? "bg-blue-700 text-white"
                        : "border border-slate-200 bg-white text-slate-600"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </header>

          {!data && (
            <section className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-800">
              <div className="flex gap-3">
                <AlertTriangle className="mt-1 h-5 w-5 shrink-0" />

                <div>
                  <h3 className="font-semibold">
                    No live telemetry packet received yet
                  </h3>

                  <p className="mt-1 text-sm leading-6">
                    Keep the Node backend running and keep ESP32 connected over
                    USB. This UI still listens only to GET /api/latest and
                    Socket.IO sensor:data.
                  </p>
                </div>
              </div>
            </section>
          )}

          {activeTab === "dashboard" && (
            <DashboardPage data={data} derived={derived} online={online} />
          )}

          {activeTab === "signal" && (
            <SignalLabPage data={data} derived={derived} online={online} />
          )}

          {activeTab === "motion" && (
            <BiomechanicsPage data={data} derived={derived} />
          )}

          {activeTab === "pipeline" && (
            <PipelinePage data={data} derived={derived} online={online} />
          )}

          {activeTab === "oled" && <OledControlPage />}

          {activeTab === "raw" && (
            <RawTelemetryPage data={data} derived={derived} />
          )}

          {activeTab === "dementia" && <DementiaPage />}

          {activeTab === "history" && <PatientHistory />}
        </section>
      </div>
    </main>
  );
}

function DashboardPage({ data, derived, online }) {
  const bpm = safeNumber(data?.bpm);
  const spo2 = safeNumber(data?.spo2);
  const temp = safeNumber(data?.mpuTemp);

  const currentRisk =
    bpm > 100 || spo2 < 94 || derived.motionQuality < 35 ? "Review" : "Stable";

  const gpsData = {
    ...data,
     latitude: data?.latitude || MOCK_LATITUDE,
  longitude: data?.longitude || MOCK_LONGITUDE,
  gpsFixStatus: data?.gpsFixStatus || "LOCATION_AVAILABLE",
  };

  return (
    <div className="space-y-5">
      <section className="grid gap-5 xl:grid-cols-[1.25fr_0.75fr]">
        <Panel className="overflow-hidden p-0">
          <div className="border-b border-slate-200 px-5 py-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-700">
                  Patient monitoring console
                </p>

                <h3 className="mt-1 text-2xl font-semibold text-slate-950">
                  Live neurological safety overview
                </h3>

                <p className="mt-1 text-sm text-slate-600">
                  A clean doctor-facing view of vitals, movement and GPS telemetry.
                </p>
              </div>

              <Badge tone={online ? "success" : "warning"}>
                {online ? "Streaming" : "Stale stream"}
              </Badge>
            </div>
          </div>

          <div className="grid gap-0 lg:grid-cols-[1fr_18rem]">
            <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-4">
              <ClinicalKpi
                label="Heart Rate"
                value={formatInteger(data?.bpm)}
                unit="BPM"
                icon={HeartPulse}
                tone="rose"
                helper={bpm > 0 ? "Optical pulse signal" : "Awaiting sensor lock"}
              />

              <ClinicalKpi
                label="SpO₂"
                value={formatInteger(data?.spo2)}
                unit="%"
                icon={Activity}
                tone="blue"
                helper={spo2 > 0 ? "Oxygen estimate" : "Awaiting sensor lock"}
              />

              <ClinicalKpi
                label="Movement"
                value={formatNumber(derived.gForce, 2)}
                unit="g"
                icon={Waves}
                tone="emerald"
                helper="Acceleration resultant"
              />

              <ClinicalKpi
  label="GPS"
  value={derived.gpsHasFix ? "Fix" : "Available"}
  unit=""
  icon={MapPin}
  tone="amber"
  helper={`${formatNumber(gpsData.latitude, 6)}, ${formatNumber(
    gpsData.longitude,
    6
  )}`}
/>
            </div>

            <div className="border-t border-slate-200 bg-slate-50 p-5 lg:border-l lg:border-t-0">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                Current review status
              </p>

              <div className="mt-4 flex items-center gap-3">
                <div
                  className={`rounded-xl border p-3 ${
                    currentRisk === "Stable"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-amber-200 bg-amber-50 text-amber-700"
                  }`}
                >
                  {currentRisk === "Stable" ? (
                    <CheckCircle2 className="h-6 w-6" />
                  ) : (
                    <AlertTriangle className="h-6 w-6" />
                  )}
                </div>

                <div>
                  <h4 className="text-xl font-semibold text-slate-950">
                    {currentRisk}
                  </h4>

                  <p className="text-sm text-slate-500">
                    Derived only for frontend display.
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-3">
                <Progress label="Vitals signal" value={derived.vitalsQuality} />
                <Progress
                  label="Movement confidence"
                  value={derived.motionQuality}
                />
                <Progress
                  label="Location confidence"
                  value={derived.gpsQuality}
                />
              </div>
            </div>
          </div>
        </Panel>

        <Panel>
          <PanelTitle
            icon={Clock3}
            title="Clinical Session"
            subtitle="Realtime device and packet freshness"
          />

          <div className="mt-5 space-y-3">
            <InfoRow
              label="Packet age"
              value={
                derived.linkAgeMs === null
                  ? "No packet"
                  : `${Math.round(derived.linkAgeMs / 1000)}s`
              }
            />
            <InfoRow label="Firmware status" value={derived.firmwareHealth} />
            <InfoRow
              label="Backend"
              value={API_BASE_URL.replace(/^https?:\/\//, "")}
            />
            <InfoRow label="Last packet" value={formatTime(data?.serverReceivedAt)} />
          </div>
        </Panel>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Heart Rate"
          value={formatInteger(data?.bpm)}
          unit="BPM"
          icon={HeartPulse}
          accent="rose"
          subtitle="MAX30100 pulse reading"
        />

        <MetricCard
          title="SpO₂"
          value={formatInteger(data?.spo2)}
          unit="%"
          icon={Activity}
          accent="blue"
          subtitle="Blood oxygen estimate"
        />

        <MetricCard
          title="MPU Temp"
          value={formatNumber(temp, 1)}
          unit="°C"
          icon={Thermometer}
          accent="amber"
          subtitle="Internal sensor temperature"
        />

        <MetricCard
          title="Satellites"
          value={formatInteger(data?.satellites)}
          unit="seen"
          icon={Compass}
          accent="green"
          subtitle={data?.gpsFixStatus || "GPS status unknown"}
        />
      </section>

      <section className="grid gap-4 xl:grid-cols-3">
        <GpsCard data={gpsData} />

        <MotionCard
          title="Accelerometer"
          icon={Waves}
          accent="emerald"
          values={[
            { label: "AX", value: data?.ax },
            { label: "AY", value: data?.ay },
            { label: "AZ", value: data?.az },
          ]}
        />

        <MotionCard
          title="Gyroscope"
          icon={Activity}
          accent="amber"
          values={[
            { label: "GX", value: data?.gx },
            { label: "GY", value: data?.gy },
            { label: "GZ", value: data?.gz },
          ]}
        />
      </section>
    </div>
  );
}

function SignalLabPage({ data, derived, online }) {
  const rows = [
    {
      label: "MAX optical channel",
      raw: `${formatInteger(data?.bpm)} BPM / ${formatInteger(data?.spo2)}%`,
      interpretation:
        safeNumber(data?.bpm) > 0
          ? "Pulse waveform detected"
          : "Finger/contact not locked",
    },
    {
      label: "GPS UART stream",
      raw: `${formatInteger(data?.gpsChars)} chars · ${formatInteger(
        data?.satellites
      )} satellites`,
      interpretation: derived.gpsHasFix
        ? "Position lock acquired"
        : "NMEA parsing without fix",
    },
    {
      label: "MPU acceleration",
      raw: `${formatNumber(derived.accelerationMagnitude, 3)} m/s²`,
      interpretation: `${formatNumber(
        derived.gForce,
        2
      )} g resultant acceleration`,
    },
    {
      label: "MPU gyroscope",
      raw: `${formatNumber(derived.gyroscopeMagnitude, 3)} °/s`,
      interpretation:
        safeNumber(derived.gyroscopeMagnitude) > 5
          ? "Rotational activity observed"
          : "Low angular movement",
    },
    {
      label: "Socket link",
      raw: online ? "packet age < 5s" : "packet timeout",
      interpretation: online
        ? "Frontend is receiving stream"
        : "Backend or USB stream may be paused",
    },
  ];

  return (
    <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
      <Panel>
        <PanelTitle
          icon={Radio}
          title="Sensor Signal Quality"
          subtitle="Doctor-readable signal confidence summary"
        />

        <div className="mt-5 space-y-4">
          <Progress
            label="Vitals optical confidence"
            value={derived.vitalsQuality}
          />
          <Progress
            label="GPS acquisition confidence"
            value={derived.gpsQuality}
          />
          <Progress label="Motion channel energy" value={derived.motionQuality} />
          <Progress
            label="Realtime socket freshness"
            value={derived.linkHealth}
          />
        </div>
      </Panel>

      <Panel>
        <PanelTitle
          icon={CircuitBoard}
          title="Peripheral Status"
          subtitle="ESP32 firmware flags from existing packet"
        />

        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
          <Flag label="OLED" ok={data?.oledOk} />
          <Flag label="MAX30100/MAX30102" ok={data?.maxOk} />
          <Flag label="MPU-6050" ok={data?.mpuOk} />
          <Flag label="GPS" ok={data?.gpsOk} />
        </div>
      </Panel>

      <Panel className="xl:col-span-2">
        <PanelTitle
          icon={Database}
          title="Telemetry Interpretation"
          subtitle="Raw readings converted into operational meaning"
        />

        <div className="mt-5 overflow-hidden rounded-xl border border-slate-200">
          <table className="w-full min-w-[720px] border-collapse bg-white text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Channel</th>
                <th className="px-4 py-3">Live raw value</th>
                <th className="px-4 py-3">System interpretation</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200">
              {rows.map((row) => (
                <tr key={row.label}>
                  <td className="px-4 py-3 font-semibold text-slate-800">
                    {row.label}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-700">
                    {row.raw}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {row.interpretation}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

function BiomechanicsPage({ data, derived }) {
  return (
    <div className="grid gap-5 xl:grid-cols-3">
      <Panel>
        <PanelTitle
          icon={Activity}
          title="Movement Resultants"
          subtitle="Calculated in frontend from existing IMU fields"
        />

        <div className="mt-5 grid gap-3">
          <LargeReading
            label="Acceleration magnitude"
            value={formatNumber(derived.accelerationMagnitude, 3)}
            unit="m/s²"
          />

          <LargeReading
            label="Gyroscope magnitude"
            value={formatNumber(derived.gyroscopeMagnitude, 3)}
            unit="°/s"
          />

          <LargeReading
            label="Estimated tilt"
            value={formatNumber(derived.postureTiltDeg, 1)}
            unit="deg"
          />
        </div>
      </Panel>

      <Panel className="xl:col-span-2">
        <PanelTitle
          icon={BarChart3}
          title="Axis Distribution"
          subtitle="Compact view of IMU axis readings"
        />

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <AxisBars
            title="Accelerometer axes"
            rows={[
              { label: "AX", value: data?.ax },
              { label: "AY", value: data?.ay },
              { label: "AZ", value: data?.az },
            ]}
            scale={12}
            unit="m/s²"
          />

          <AxisBars
            title="Gyroscope axes"
            rows={[
              { label: "GX", value: data?.gx },
              { label: "GY", value: data?.gy },
              { label: "GZ", value: data?.gz },
            ]}
            scale={20}
            unit="°/s"
          />
        </div>
      </Panel>

      <Panel className="xl:col-span-3">
        <PanelTitle
          icon={AlertTriangle}
          title="Clinical Movement Heuristics"
          subtitle="Frontend explanation indicators only"
        />

        <div className="mt-5 grid gap-3 md:grid-cols-3">
          <Heuristic
            label="Static posture"
            status={
              derived.gForce > 0.75 && derived.gForce < 1.35
                ? "Stable"
                : "Needs observation"
            }
            detail="Expected resting acceleration is near 1 g."
          />

          <Heuristic
            label="Rotational spike"
            status={
              derived.gyroscopeMagnitude > 25
                ? "High rotation"
                : "Normal rotation"
            }
            detail="Uses resultant angular velocity."
          />

          <Heuristic
            label="Thermal sanity"
            status={safeNumber(data?.mpuTemp) > 55 ? "High sensor temp" : "Nominal"}
            detail="MPU internal temperature is not body temperature."
          />
        </div>
      </Panel>
    </div>
  );
}

function PipelinePage({ data, derived, online }) {
  const steps = [
    {
      title: "ESP32 firmware",
      icon: Cpu,
      status: "Collects MAX + MPU + GPS",
      detail: "Serial JSON packet remains unchanged.",
    },
    {
      title: "USB serial transport",
      icon: Usb,
      status: data ? "Streaming packet" : "Waiting for packet",
      detail: "No Wi-Fi dependency between ESP32 and laptop.",
    },
    {
      title: "Node backend",
      icon: Server,
      status: API_BASE_URL,
      detail: "Existing REST and Socket.IO bridge.",
    },
    {
      title: "React subscriber",
      icon: Radio,
      status: online ? "Socket fresh" : "Socket stale",
      detail: "Listens to sensor:data event.",
    },
    {
      title: "Clinical UI layer",
      icon: Brain,
      status: "Visualization only",
      detail: "No backend decision or data contract changed.",
    },
  ];

  return (
    <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
      <Panel>
        <PanelTitle
          icon={Usb}
          title="End-to-End Data Path"
          subtitle="Unchanged working pipeline"
        />

        <div className="mt-5 space-y-3">
          {steps.map((step, index) => {
            const Icon = step.icon;

            return (
              <div
                key={step.title}
                className="flex gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700">
                  <Icon className="h-5 w-5" />
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Stage {index + 1}
                  </p>

                  <h3 className="font-semibold text-slate-950">{step.title}</h3>

                  <p className="mt-1 text-sm font-medium text-slate-700">
                    {step.status}
                  </p>

                  <p className="text-xs leading-5 text-slate-500">
                    {step.detail}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </Panel>

      <Panel>
        <PanelTitle
          icon={TerminalSquare}
          title="Runtime Diagnostics"
          subtitle="Demo and viva-friendly technical evidence"
        />

        <div className="mt-5 grid gap-3 md:grid-cols-2">
          <Diagnostic label="API base URL" value={API_BASE_URL} />
          <Diagnostic label="Socket event" value="sensor:data" />
          <Diagnostic label="Latest endpoint" value="GET /api/latest" />
          <Diagnostic label="Offline threshold" value={`${OFFLINE_AFTER_MS / 1000}s`} />
          <Diagnostic label="Packet source" value={derived.packetSource} />
          <Diagnostic label="Firmware health" value={derived.firmwareHealth} />
          <Diagnostic
            label="Server received at"
            value={data?.serverReceivedAt || "No packet yet"}
            className="md:col-span-2"
          />
        </div>
      </Panel>
    </div>
  );
}

function OledControlPage() {
  return <OledMessagePanel />;
}

function RawTelemetryPage({ data, derived }) {
  const normalized = data
    ? JSON.stringify(data, null, 2)
    : "// No sensor packet received yet";

  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Panel>
        <PanelTitle
          icon={TerminalSquare}
          title="Raw JSON Packet"
          subtitle="Latest payload received by frontend"
        />

        <pre className="mt-5 max-h-[34rem] overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-4 text-xs leading-5 text-emerald-100">
          {normalized}
        </pre>
      </Panel>

      <Panel>
        <PanelTitle
          icon={Database}
          title="Derived Frontend View Model"
          subtitle="Computed only for UI explanation"
        />

        <pre className="mt-5 max-h-[34rem] overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-4 text-xs leading-5 text-blue-100">
          {JSON.stringify(
            {
              accelerationMagnitude: Number(
                derived.accelerationMagnitude.toFixed(4)
              ),
              gyroscopeMagnitude: Number(derived.gyroscopeMagnitude.toFixed(4)),
              gForce: Number(derived.gForce.toFixed(4)),
              postureTiltDeg: Number(derived.postureTiltDeg.toFixed(2)),
              gpsQuality: Number(derived.gpsQuality.toFixed(2)),
              vitalsQuality: Number(derived.vitalsQuality.toFixed(2)),
              motionQuality: Number(derived.motionQuality.toFixed(2)),
              packetSource: derived.packetSource,
            },
            null,
            2
          )}
        </pre>
      </Panel>
    </div>
  );
}

function DementiaPage() {
  return <DementiaAssessment />;
}

function TopMetric({ label, value, icon: Icon, positive }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
      <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
        <Icon className={`h-4 w-4 ${positive ? "text-emerald-600" : "text-slate-500"}`} />
        {label}
      </div>

      <p className="mt-1 truncate text-sm font-semibold text-slate-950">
        {value}
      </p>
    </div>
  );
}

function StatusDot({ online }) {
  return (
    <span
      className={`inline-flex h-2.5 w-2.5 rounded-full ${
        online ? "animate-pulse bg-emerald-500" : "bg-slate-400"
      }`}
    />
  );
}

function Panel({ children, className = "" }) {
  return (
    <section
      className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}
    >
      {children}
    </section>
  );
}

function PanelTitle({ icon: Icon, title, subtitle }) {
  return (
    <div className="flex items-start gap-3">
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-700">
        <Icon className="h-5 w-5" />
      </div>

      <div>
        <h3 className="text-lg font-semibold text-slate-950">{title}</h3>

        {subtitle && (
          <p className="mt-1 text-sm leading-5 text-slate-500">{subtitle}</p>
        )}
      </div>
    </div>
  );
}

function Badge({ children, tone = "neutral" }) {
  const tones = {
    success: "border-emerald-200 bg-emerald-50 text-emerald-700",
    warning: "border-amber-200 bg-amber-50 text-amber-700",
    neutral: "border-slate-200 bg-slate-50 text-slate-700",
  };

  return (
    <span
      className={`inline-flex w-fit rounded-full border px-3 py-1 text-xs font-semibold ${
        tones[tone] || tones.neutral
      }`}
    >
      {children}
    </span>
  );
}

function ClinicalKpi({ label, value, unit, icon: Icon, tone, helper }) {
  const tones = {
    rose: "border-rose-100 bg-rose-50 text-rose-700",
    blue: "border-blue-100 bg-blue-50 text-blue-700",
    emerald: "border-emerald-100 bg-emerald-50 text-emerald-700",
    amber: "border-amber-100 bg-amber-50 text-amber-700",
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex items-start justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          {label}
        </p>

        <div className={`rounded-lg border p-2 ${tones[tone]}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>

      <div className="mt-3 flex items-end gap-2">
        <p className="text-3xl font-semibold text-slate-950">{value}</p>

        {unit && (
          <span className="pb-1 text-sm font-semibold text-slate-500">
            {unit}
          </span>
        )}
      </div>

      <p className="mt-2 text-xs leading-5 text-slate-500">{helper}</p>
    </div>
  );
}

function Progress({ label, value }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-sm">
        <span className="font-medium text-slate-600">{label}</span>
        <span className="font-semibold text-slate-950">
          {formatNumber(value, 0)}%
        </span>
      </div>

      <div className="h-2 rounded-full bg-slate-100">
        <div
          className="h-2 rounded-full bg-blue-700"
          style={{ width: `${clamp(value, 0, 100)}%` }}
        />
      </div>
    </div>
  );
}

function InfoRow({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5">
      <span className="text-sm text-slate-500">{label}</span>
      <span className="truncate text-right text-sm font-semibold text-slate-950">
        {value}
      </span>
    </div>
  );
}

function Flag({ label, ok }) {
  const healthy = ok === true;

  return (
    <div
      className={`flex items-center justify-between rounded-xl border p-3 ${
        healthy
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : "border-amber-200 bg-amber-50 text-amber-700"
      }`}
    >
      <span className="text-sm font-semibold">{label}</span>

      <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide">
        {healthy ? (
          <CheckCircle2 className="h-4 w-4" />
        ) : (
          <AlertTriangle className="h-4 w-4" />
        )}
        {healthy ? "OK" : "Check"}
      </span>
    </div>
  );
}

function LargeReading({ label, value, unit }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </p>

      <p className="mt-2 text-3xl font-semibold text-slate-950">
        {value} <span className="text-sm font-semibold text-slate-500">{unit}</span>
      </p>
    </div>
  );
}

function AxisBars({ title, rows, scale, unit }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <h4 className="mb-4 font-semibold text-slate-950">{title}</h4>

      <div className="space-y-3">
        {rows.map((row) => {
          const value = safeNumber(row.value);
          const width = clamp((Math.abs(value) / scale) * 100, 3, 100);

          return (
            <div key={row.label}>
              <div className="mb-1 flex justify-between text-xs font-semibold text-slate-500">
                <span>{row.label}</span>

                <span className="font-mono">
                  {formatNumber(value, 2)} {unit}
                </span>
              </div>

              <div className="h-2.5 rounded-full bg-white ring-1 ring-slate-200">
                <div
                  className="h-2.5 rounded-full bg-slate-700"
                  style={{ width: `${width}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Heuristic({ label, status, detail }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </p>

      <h4 className="mt-2 text-lg font-semibold text-slate-950">{status}</h4>

      <p className="mt-1 text-sm leading-5 text-slate-500">{detail}</p>
    </div>
  );
}

function Diagnostic({ label, value, className = "" }) {
  return (
    <div className={`rounded-xl border border-slate-200 bg-slate-50 p-4 ${className}`}>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </p>

      <p className="mt-2 break-words font-mono text-sm font-semibold text-slate-950">
        {value}
      </p>
    </div>
  );
}