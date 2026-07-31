"use client";

import { useState, useEffect, Suspense, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  MapPin, Sprout, CloudRain, ShieldAlert, Droplets, IndianRupee,
  ShoppingBag, PackageCheck, Plus, CheckCircle2, Download, Share2,
  Camera, Calendar, ArrowRight, Bell
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { useAuth, useTheme } from "@/lib/context";
import { db } from "@/lib/db";
import { resolveUserCoords } from "@/lib/geo";
import { getNextHoursSlice } from "@/lib/weather-window";
import { downloadPdfDocument } from "@/lib/pdf-builder";
import {
  loadFarmerWorkspace,
  saveFarmerWorkspace,
  computeCropGrowthStage,
  getSchemeInsuranceReminders,
  type ActivityType,
  type FarmerWorkspaceData,
  type ShareScope,
} from "@/lib/farmer-workspace";
import { PJS, MRP, shadow } from "@/lib/ds";
import { toast } from "sonner";

type ModalKind = "farm" | "field" | "crop" | "activity" | null;

function FarmerDashboardInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const { d, isDark } = useTheme();

  const [ws, setWs] = useState<FarmerWorkspaceData>({ farms: [], fields: [], cropCycles: [], activities: [] });
  const [scans, setScans] = useState<any[]>([]);
  const [openExpertCases, setOpenExpertCases] = useState(0);
  const [batchesCount, setBatchesCount] = useState(0);
  const [enquiriesCount, setEnquiriesCount] = useState(0);
  const [contractsCount, setContractsCount] = useState(0);
  const [settledCount, setSettledCount] = useState(0);
  const [bestMarket, setBestMarket] = useState<{ name: string; price: number; source: string } | null>(null);
  const [weather, setWeather] = useState<{
    temp: number | null;
    maxRain6h: number | null;
    maxWind6h: number | null;
    severe: boolean;
    source: string;
    updatedAt: string | null;
  }>({ temp: null, maxRain6h: null, maxWind6h: null, severe: false, source: "Loading…", updatedAt: null });

  const [modal, setModal] = useState<ModalKind>(null);

  // Form states
  const [farmName, setFarmName] = useState("");
  const [farmAcres, setFarmAcres] = useState(3);
  const [fieldName, setFieldName] = useState("");
  const [fieldFarmId, setFieldFarmId] = useState("");
  const [fieldAcres, setFieldAcres] = useState(1.5);
  const [fieldSoil, setFieldSoil] = useState("Black Cotton (Clayey)");
  const [fieldIrrigation, setFieldIrrigation] = useState("Drip");
  const [fieldLat, setFieldLat] = useState<string>("");
  const [fieldLon, setFieldLon] = useState<string>("");
  const [boundaryText, setBoundaryText] = useState("");

  const [cropName, setCropName] = useState("Tomato");
  const [cropVariety, setCropVariety] = useState("");
  const [sowingDate, setSowingDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [harvestDate, setHarvestDate] = useState(
    () => new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10)
  );
  const [cropArea, setCropArea] = useState(1);

  const [actType, setActType] = useState<ActivityType>("irrigation");
  const [actTitle, setActTitle] = useState("");
  const [actNotes, setActNotes] = useState("");
  const [actScheduled, setActScheduled] = useState(new Date().toISOString().slice(0, 10));
  const [actShare, setActShare] = useState<ShareScope>("none");
  const [actPhoto, setActPhoto] = useState<string | undefined>(undefined);

  const primaryBtn = isDark ? "#34d399" : "#166534";
  const primaryText = isDark ? "#052e16" : "#ffffff";

  useEffect(() => {
    setWs(loadFarmerWorkspace(user?.id));
  }, [user?.id]);

  useEffect(() => {
    const view = searchParams.get("view");
    if (view === "farms") setModal("farm");
    else if (view === "crops") setModal("crop");
  }, [searchParams]);

  const updateWs = (next: FarmerWorkspaceData) => {
    setWs(next);
    saveFarmerWorkspace(user?.id, next);
  };

  useEffect(() => {
    let active = true;
    async function loadLive() {
      const uid = user?.id || "f1";
      const crop = user?.crops?.[0] || "Tomato";
      const coords = resolveUserCoords(user?.district, user?.state);

      const [scansData, marketRes, directRes, tradeRes, weatherRes] = await Promise.all([
        db.getScans(user?.id).catch(() => []),
        fetch(`/api/markets?crop=${encodeURIComponent(crop)}&weight=500&lat=${coords.lat}&lon=${coords.lon}`).then(r => (r.ok ? r.json() : null)).catch(() => null),
        fetch("/api/direct").then(r => (r.ok ? r.json() : null)).catch(() => null),
        fetch(`/api/trade?role=seller&userId=${encodeURIComponent(uid)}`).then(r => (r.ok ? r.json() : null)).catch(() => null),
        fetch(`https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}&current=temperature_2m,wind_speed_10m&hourly=precipitation_probability,wind_speed_10m&forecast_days=2&timezone=auto`).then(r => (r.ok ? r.json() : null)).catch(() => null),
      ]);

      if (!active) return;

      const sList = Array.isArray(scansData) ? scansData : [];
      setScans(sList);
      setOpenExpertCases(sList.filter((s: any) => String(s.status || "").toLowerCase() === "consulting").length);

      if (marketRes?.bestMarket?.price) {
        setBestMarket({
          name: marketRes.bestMarket.name,
          price: Number(marketRes.bestMarket.price),
          source: marketRes.source === "live_agmarknet" ? "Live AGMARKNET" : "Reference APMC baseline",
        });
      }

      setBatchesCount(Array.isArray(directRes?.batches) ? directRes.batches.length : 0);
      setEnquiriesCount(Array.isArray(tradeRes?.enquiries) ? tradeRes.enquiries.length : 0);
      setContractsCount(Array.isArray(tradeRes?.contracts) ? tradeRes.contracts.length : 0);
      setSettledCount(Array.isArray(tradeRes?.settlements) ? tradeRes.settlements.length : 0);

      if (weatherRes?.hourly) {
        const w6 = getNextHoursSlice(weatherRes.hourly, weatherRes.current?.time, 6);
        const maxRain = w6.precipitationProbabilities.length ? Math.max(...w6.precipitationProbabilities) : 0;
        const maxWind = w6.windSpeeds.length ? Math.max(...w6.windSpeeds) : 0;
        setWeather({
          temp: Math.round(weatherRes.current?.temperature_2m ?? 0),
          maxRain6h: Math.round(maxRain),
          maxWind6h: Math.round(maxWind),
          severe: maxRain >= 50 || maxWind >= 20,
          source: "Open-Meteo Live",
          updatedAt: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
        });
      } else {
        setWeather({
          temp: null,
          maxRain6h: null,
          maxWind6h: null,
          severe: false,
          source: "Offline / Unavailable",
          updatedAt: null,
        });
      }
    }
    loadLive();
    return () => { active = false; };
  }, [user?.id, user?.district, user?.state, user?.crops]);

  const totalAcres = ws.farms.reduce((sum, f) => sum + Number(f.totalAcres || 0), 0);
  const activeCrops = ws.cropCycles.filter(c => c.status === "active");
  const todayIso = new Date().toISOString().slice(0, 10);
  const dueTodayTasks = ws.activities.filter(a => !a.completed && (!a.scheduledFor || a.scheduledFor <= todayIso));
  const dueIrrigationCount = dueTodayTasks.filter(a => a.activityType === "irrigation").length;

  const primaryCropCycle = activeCrops[0];
  const primaryStage = primaryCropCycle
    ? computeCropGrowthStage(primaryCropCycle.sowingDate, primaryCropCycle.expectedHarvestDate)
    : null;

  const captureGps = () => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      toast.error("GPS not available in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      pos => {
        setFieldLat(pos.coords.latitude.toFixed(5));
        setFieldLon(pos.coords.longitude.toFixed(5));
        toast.success("GPS coordinates captured.");
      },
      () => toast.error("Could not access GPS permission.")
    );
  };

  const handleAddFarm = (e: FormEvent) => {
    e.preventDefault();
    if (!farmName.trim()) return;
    const farm = {
      id: `farm-${Date.now()}`,
      userId: user?.id || "guest",
      name: farmName.trim(),
      state: user?.state || "Maharashtra",
      district: user?.district || "",
      village: user?.village || "",
      totalAcres: Number(farmAcres) || 1,
      createdAt: new Date().toISOString(),
    };
    updateWs({ ...ws, farms: [farm, ...ws.farms] });
    setFarmName("");
    setModal(null);
    toast.success("Farm added.");
  };

  const handleAddField = (e: FormEvent) => {
    e.preventDefault();
    if (!fieldName.trim()) return;
    const boundaryCoords: [number, number][] = boundaryText
      .split(/\r?\n/)
      .map(line => line.split(",").map(s => Number(s.trim())))
      .filter(pair => pair.length === 2 && Number.isFinite(pair[0]) && Number.isFinite(pair[1])) as [number, number][];
    const field = {
      id: `field-${Date.now()}`,
      farmId: fieldFarmId || ws.farms[0]?.id || "default-farm",
      name: fieldName.trim(),
      areaAcres: Number(fieldAcres) || 1,
      soilType: fieldSoil,
      irrigationType: fieldIrrigation,
      centerLat: fieldLat ? Number(fieldLat) : undefined,
      centerLon: fieldLon ? Number(fieldLon) : undefined,
      boundaryCoords: boundaryCoords.length >= 3 ? boundaryCoords : undefined,
      createdAt: new Date().toISOString(),
    };
    updateWs({ ...ws, fields: [field, ...ws.fields] });
    setFieldName("");
    setBoundaryText("");
    setModal(null);
    toast.success("Field mapped and saved.");
  };

  const handleAddCrop = (e: FormEvent) => {
    e.preventDefault();
    const cycle = {
      id: `crop-${Date.now()}`,
      fieldId: ws.fields[0]?.id,
      crop: cropName.trim() || "Tomato",
      variety: cropVariety.trim() || "Standard",
      sowingDate,
      expectedHarvestDate: harvestDate,
      areaAcres: Number(cropArea) || 1,
      status: "active" as const,
      createdAt: new Date().toISOString(),
    };
    updateWs({ ...ws, cropCycles: [cycle, ...ws.cropCycles] });
    setCropVariety("");
    setModal(null);
    toast.success("Crop cycle added.");
  };

  const handleAddActivity = (e: FormEvent) => {
    e.preventDefault();
    const act = {
      id: `act-${Date.now()}`,
      fieldId: ws.fields[0]?.id,
      cropCycleId: activeCrops[0]?.id,
      activityType: actType,
      title: actTitle.trim() || `${actType[0].toUpperCase()}${actType.slice(1)} task`,
      notes: actNotes.trim(),
      photoDataUrl: actPhoto,
      scheduledFor: actScheduled,
      completed: false,
      sharedWith: actShare,
      createdAt: new Date().toISOString(),
    };
    updateWs({ ...ws, activities: [act, ...ws.activities] });
    setActTitle("");
    setActNotes("");
    setActPhoto(undefined);
    setModal(null);
    toast.success("Farm activity logged.");
  };

  const toggleActivityDone = (id: string) => {
    updateWs({
      ...ws,
      activities: ws.activities.map(a => (a.id === id ? { ...a, completed: !a.completed } : a)),
    });
  };

  const cycleShareScope = (id: string) => {
    const order: ShareScope[] = ["none", "agronomist", "buyer", "both"];
    updateWs({
      ...ws,
      activities: ws.activities.map(a => {
        if (a.id !== id) return a;
        const next = order[(order.indexOf(a.sharedWith) + 1) % order.length];
        return { ...a, sharedWith: next };
      }),
    });
  };

  const handleDownloadReport = () => {
    downloadPdfDocument(
      {
        title: "AGRI-GUARD - FARM OPERATIONS REPORT",
        subtitle: `${user?.name || "Farmer"} | ${new Date().toLocaleDateString("en-IN")}`,
        metadata: {
          Farms: `${ws.farms.length} (${totalAcres} acres)`,
          "Active Crops": `${activeCrops.length}`,
          "Logged Activities": `${ws.activities.length}`,
          "Best Mandi Price": bestMarket ? `INR ${bestMarket.price}/qtl (${bestMarket.source})` : "Unavailable",
          "Weather Source": `${weather.source}${weather.updatedAt ? ` at ${weather.updatedAt}` : ""}`,
        },
        sections: [
          {
            heading: "Active Crop Cycles",
            lines: activeCrops.length
              ? activeCrops.map(c => `${c.crop} (${c.variety}) - ${c.areaAcres} ac - Sown ${c.sowingDate}, Harvest ${c.expectedHarvestDate}`)
              : ["No active crop cycles recorded."],
          },
          {
            heading: "Recent Farm Activities",
            lines: ws.activities.length
              ? ws.activities.slice(0, 15).map(a => `[${a.completed ? "DONE" : "DUE"}] ${a.activityType.toUpperCase()}: ${a.title} (Shared: ${a.sharedWith})`)
              : ["No activities recorded yet."],
          },
        ],
      },
      "AgriGuard-Farm-Report.pdf"
    );
  };

  const activityChartData = ["sowing", "irrigation", "fertiliser", "spraying", "pruning", "harvesting"].map(t => ({
    type: t.slice(0, 5),
    count: ws.activities.filter(a => a.activityType === t).length,
  }));

  const reminders = getSchemeInsuranceReminders();

  return (
    <div className="tabular-nums">
      {/* Header & Quick Actions */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>
        <div>
          <h1 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 25, color: d.text, margin: "0 0 4px", letterSpacing: "-0.02em" }}>
            Welcome back, {user?.name?.split(" ")[0] || "Farmer"}
          </h1>
          <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted, margin: 0 }}>
            Weather: <strong>{weather.source}</strong>{weather.updatedAt ? ` · Updated ${weather.updatedAt}` : ""}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button onClick={() => setModal("farm")} style={{ padding: "8px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.card, color: d.text, fontFamily: PJS, fontWeight: 700, fontSize: 12, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 5 }}>
            <Plus size={14} /> Farm
          </button>
          <button onClick={() => setModal("field")} style={{ padding: "8px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.card, color: d.text, fontFamily: PJS, fontWeight: 700, fontSize: 12, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 5 }}>
            <MapPin size={14} /> Map Field
          </button>
          <button onClick={() => setModal("crop")} style={{ padding: "8px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.card, color: d.text, fontFamily: PJS, fontWeight: 700, fontSize: 12, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 5 }}>
            <Sprout size={14} /> Crop Cycle
          </button>
          <button onClick={() => setModal("activity")} style={{ padding: "8px 14px", borderRadius: 8, border: "none", background: primaryBtn, color: primaryText, fontFamily: PJS, fontWeight: 700, fontSize: 12.5, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 5 }}>
            <Plus size={14} /> Log Activity
          </button>
          <button onClick={handleDownloadReport} style={{ padding: "8px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.card, color: d.text, fontFamily: PJS, fontWeight: 700, fontSize: 12, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 5 }}>
            <Download size={14} /> Report PDF
          </button>
        </div>
      </div>

      {/* SECTION 1: IMPORTANT NUMBERS AT THE TOP (8 KPI Cards) */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12, marginBottom: 22 }}>
        {[
          { label: "My Farms & Area", val: `${totalAcres.toFixed(1)} ac`, sub: `${ws.farms.length} farm(s) · ${ws.fields.length} field(s)`, icon: MapPin, col: "#166534", path: undefined },
          { label: "Active Crops & Stage", val: `${activeCrops.length} Active`, sub: primaryCropCycle && primaryStage ? `${primaryCropCycle.crop}: ${primaryStage.stage}` : "Add a crop cycle", icon: Sprout, col: "#0f766e", path: undefined },
          { label: "Weather & Spray Alert", val: weather.temp !== null ? `${weather.temp}°C` : "—", sub: weather.maxRain6h !== null ? `Next 6h rain ${weather.maxRain6h}% · wind ${weather.maxWind6h} km/h` : weather.source, icon: CloudRain, col: weather.severe ? "#b91c1c" : "#0369a1", path: "/app/weather" },
          { label: "Crop Health & Cases", val: `${scans.length} Scans`, sub: `${openExpertCases} open expert case(s)`, icon: ShieldAlert, col: "#c2410c", path: "/app/scanner" },
          { label: "Irrigation Due Today", val: `${dueIrrigationCount} Due`, sub: "View FAO-56 drip schedule", icon: Droplets, col: "#0369a1", path: "/app/irrigation" },
          { label: "Current Mandi Price", val: bestMarket ? `₹${bestMarket.price}/qtl` : "—", sub: bestMarket ? bestMarket.source : "Check Mandi-Pro", icon: IndianRupee, col: "#15803d", path: "/app/markets" },
          { label: "Listings & Enquiries", val: `${batchesCount} / ${enquiriesCount}`, sub: "Batches listed / buyer RFQs", icon: ShoppingBag, col: "#6d28d9", path: "/app/direct" },
          { label: "Orders & Settlements", val: `${contractsCount} / ${settledCount}`, sub: "Signed contracts / paid", icon: PackageCheck, col: "#166534", path: "/app/direct" },
        ].map(k => (
          <div
            key={k.label}
            onClick={() => k.path && router.push(k.path)}
            style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 12, padding: 16, boxShadow: shadow(isDark, 1), cursor: k.path ? "pointer" : "default" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <span style={{ fontFamily: MRP, fontSize: 11.5, fontWeight: 600, color: d.textMuted }}>{k.label}</span>
              <k.icon size={15} color={k.col} />
            </div>
            <p style={{ fontFamily: PJS, fontWeight: 800, fontSize: 21, color: d.text, margin: "0 0 3px" }}>{k.val}</p>
            <p style={{ fontFamily: MRP, fontSize: 11, color: d.textMuted, margin: 0 }}>{k.sub}</p>
          </div>
        ))}
      </div>

      {/* SECTION 2: TODAY'S TASKS & REMINDERS (Middle) */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16, marginBottom: 22 }}>
        <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 20, boxShadow: shadow(isDark, 1) }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 16, color: d.text, margin: 0 }}>
              Today&apos;s Farm Tasks ({dueTodayTasks.length})
            </h2>
            <button onClick={() => setModal("activity")} style={{ background: "transparent", border: "none", color: primaryBtn, fontFamily: PJS, fontWeight: 700, fontSize: 12, cursor: "pointer" }}>
              + Add Task
            </button>
          </div>
          {dueTodayTasks.length === 0 ? (
            <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted, margin: 0 }}>
              No tasks due today. Use &ldquo;Log Activity&rdquo; to schedule irrigation, fertiliser, spraying, pruning, or harvesting.
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {dueTodayTasks.slice(0, 6).map(t => (
                <div key={t.id} style={{ padding: 11, borderRadius: 9, background: d.bgAlt, border: `1px solid ${d.border}`, display: "flex", alignItems: "center", gap: 10 }}>
                  <button
                    onClick={() => toggleActivityDone(t.id)}
                    aria-label="Complete task"
                    style={{ background: "transparent", border: "none", cursor: "pointer", padding: 0, color: d.textMuted }}
                  >
                    <CheckCircle2 size={18} color={t.completed ? primaryBtn : d.textMuted} />
                  </button>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 13, color: d.text, margin: 0 }}>{t.title}</p>
                    <p style={{ fontFamily: MRP, fontSize: 11.5, color: d.textMuted, margin: 0, textTransform: "capitalize" }}>
                      {t.activityType} {t.scheduledFor ? `· Due ${t.scheduledFor}` : ""}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Scheme & Insurance Reminders */}
        <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 20, boxShadow: shadow(isDark, 1) }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 12 }}>
            <Bell size={16} color="#c2410c" />
            <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 16, color: d.text, margin: 0 }}>
              Scheme & Insurance Reminders
            </h2>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {reminders.map(r => (
              <div key={r.id} style={{ padding: 12, borderRadius: 9, background: d.bgAlt, border: `1px solid ${d.border}`, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                <div>
                  <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 13.5, color: d.text, margin: "0 0 2px" }}>{r.title}</p>
                  <p style={{ fontFamily: MRP, fontSize: 12, color: d.textMuted, margin: 0 }}>{r.detail}</p>
                </div>
                <button onClick={() => router.push(r.actionPath)} style={{ background: "transparent", border: "none", color: primaryBtn, cursor: "pointer", padding: 4 }}>
                  <ArrowRight size={16} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* SECTION 3: RECENT ACTIVITY, SHARING & CHART (Below) */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
        <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 20, boxShadow: shadow(isDark, 1) }}>
          <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 16, color: d.text, margin: "0 0 12px" }}>
            Recent Farm Activity & Shared Records
          </h2>
          {ws.activities.length === 0 ? (
            <p style={{ fontFamily: MRP, fontSize: 13, color: d.textMuted, margin: 0 }}>
              No activities logged yet. All records save offline-first for field use.
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
              {ws.activities.slice(0, 8).map(a => (
                <div key={a.id} style={{ padding: 11, borderRadius: 9, background: d.bgAlt, border: `1px solid ${d.border}`, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                    {a.photoDataUrl && <Camera size={14} color={primaryBtn} />}
                    <div>
                      <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 13, color: d.text, margin: 0, textDecoration: a.completed ? "line-through" : "none" }}>
                        {a.title}
                      </p>
                      <p style={{ fontFamily: MRP, fontSize: 11, color: d.textMuted, margin: 0, textTransform: "capitalize" }}>
                        {a.activityType} {a.notes ? `· ${a.notes}` : ""}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => cycleShareScope(a.id)}
                    style={{ padding: "4px 9px", borderRadius: 6, border: `1px solid ${d.border}`, background: d.card, color: a.sharedWith === "none" ? d.textMuted : primaryBtn, fontFamily: MRP, fontWeight: 700, fontSize: 11, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4 }}
                  >
                    <Share2 size={11} /> {a.sharedWith === "none" ? "Private" : `Shared: ${a.sharedWith}`}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, padding: 20, boxShadow: shadow(isDark, 1) }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 12 }}>
            <Calendar size={16} color={primaryBtn} />
            <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 16, color: d.text, margin: 0 }}>Activity Breakdown</h2>
          </div>
          <div style={{ width: "100%", height: 210 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={activityChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke={d.border} />
                <XAxis dataKey="type" stroke={d.textMuted} fontSize={11} />
                <YAxis allowDecimals={false} stroke={d.textMuted} fontSize={11} />
                <Tooltip />
                <Bar dataKey="count" fill={primaryBtn} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* MODALS */}
      {modal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", backdropFilter: "blur(3px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 120, padding: 16 }}>
          <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 14, width: "100%", maxWidth: 460, padding: 22 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <h2 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 18, color: d.text, margin: 0 }}>
                {modal === "farm" ? "Add Farm" : modal === "field" ? "Map Field (GPS / Boundary)" : modal === "crop" ? "Add Crop Cycle" : "Log Farm Activity"}
              </h2>
              <button onClick={() => setModal(null)} style={{ background: "transparent", border: "none", color: d.textMuted, fontSize: 18, cursor: "pointer" }}>✕</button>
            </div>

            {modal === "farm" && (
              <form onSubmit={handleAddFarm} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <input required value={farmName} onChange={e => setFarmName(e.target.value)} placeholder="Farm name (e.g. North Plot)" style={{ padding: "10px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 13 }} />
                <input type="number" min={0.1} step={0.1} value={farmAcres} onChange={e => setFarmAcres(Number(e.target.value))} placeholder="Total area (acres)" style={{ padding: "10px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 13 }} />
                <button type="submit" style={{ padding: 11, borderRadius: 8, border: "none", background: primaryBtn, color: primaryText, fontFamily: PJS, fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}>Save Farm</button>
              </form>
            )}

            {modal === "field" && (
              <form onSubmit={handleAddField} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <input required value={fieldName} onChange={e => setFieldName(e.target.value)} placeholder="Field name (e.g. Drip Block A)" style={{ padding: "10px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 13 }} />
                {ws.farms.length > 0 && (
                  <select value={fieldFarmId} onChange={e => setFieldFarmId(e.target.value)} style={{ padding: "10px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 13 }}>
                    {ws.farms.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                  </select>
                )}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <input type="number" min={0.1} step={0.1} value={fieldAcres} onChange={e => setFieldAcres(Number(e.target.value))} placeholder="Acres" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 13 }} />
                  <select value={fieldIrrigation} onChange={e => setFieldIrrigation(e.target.value)} style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 13 }}>
                    <option>Drip</option><option>Sprinkler</option><option>Flood</option><option>Rainfed</option>
                  </select>
                </div>
                <select value={fieldSoil} onChange={e => setFieldSoil(e.target.value)} style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 13 }}>
                  <option>Black Cotton (Clayey)</option><option>Red Loamy</option><option>Sandy Loam</option>
                </select>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: 8 }}>
                  <input value={fieldLat} onChange={e => setFieldLat(e.target.value)} placeholder="Latitude" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 12.5 }} />
                  <input value={fieldLon} onChange={e => setFieldLon(e.target.value)} placeholder="Longitude" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 12.5 }} />
                  <button type="button" onClick={captureGps} style={{ padding: "9px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: PJS, fontWeight: 700, fontSize: 12, cursor: "pointer" }}>GPS</button>
                </div>
                <textarea rows={2} value={boundaryText} onChange={e => setBoundaryText(e.target.value)} placeholder="Optional boundary points (one lat,lon per line)" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 12 }} />
                <button type="submit" style={{ padding: 11, borderRadius: 8, border: "none", background: primaryBtn, color: primaryText, fontFamily: PJS, fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}>Save Field</button>
              </form>
            )}

            {modal === "crop" && (
              <form onSubmit={handleAddCrop} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <input required value={cropName} onChange={e => setCropName(e.target.value)} placeholder="Crop (e.g. Tomato)" style={{ padding: "10px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 13 }} />
                <input value={cropVariety} onChange={e => setCropVariety(e.target.value)} placeholder="Variety (e.g. Abhinav F1)" style={{ padding: "10px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 13 }} />
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <input type="date" value={sowingDate} onChange={e => setSowingDate(e.target.value)} style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 12.5 }} />
                  <input type="date" value={harvestDate} onChange={e => setHarvestDate(e.target.value)} style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 12.5 }} />
                </div>
                <input type="number" min={0.1} step={0.1} value={cropArea} onChange={e => setCropArea(Number(e.target.value))} placeholder="Area (acres)" style={{ padding: "10px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 13 }} />
                <button type="submit" style={{ padding: 11, borderRadius: 8, border: "none", background: primaryBtn, color: primaryText, fontFamily: PJS, fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}>Save Crop Cycle</button>
              </form>
            )}

            {modal === "activity" && (
              <form onSubmit={handleAddActivity} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <select value={actType} onChange={e => setActType(e.target.value as ActivityType)} style={{ padding: "10px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 13 }}>
                  <option value="sowing">Sowing</option>
                  <option value="irrigation">Irrigation</option>
                  <option value="fertiliser">Fertiliser</option>
                  <option value="spraying">Spraying</option>
                  <option value="pruning">Pruning</option>
                  <option value="harvesting">Harvesting</option>
                </select>
                <input value={actTitle} onChange={e => setActTitle(e.target.value)} placeholder="Activity summary" style={{ padding: "10px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 13 }} />
                <textarea rows={2} value={actNotes} onChange={e => setActNotes(e.target.value)} placeholder="Notes (dosage, litres, labour, observations)" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 12.5 }} />
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <input type="date" value={actScheduled} onChange={e => setActScheduled(e.target.value)} aria-label="Reminder date" style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 12.5 }} />
                  <select value={actShare} onChange={e => setActShare(e.target.value as ShareScope)} style={{ padding: "9px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgAlt, color: d.text, fontFamily: MRP, fontSize: 12.5 }}>
                    <option value="none">Private</option>
                    <option value="agronomist">Share: Agronomist</option>
                    <option value="buyer">Share: Buyer</option>
                    <option value="both">Share: Both</option>
                  </select>
                </div>
                <input
                  type="file"
                  accept="image/*"
                  onChange={e => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onloadend = () => setActPhoto(reader.result as string);
                    reader.readAsDataURL(file);
                  }}
                  style={{ fontFamily: MRP, fontSize: 12, color: d.textSub }}
                />
                <button type="submit" style={{ padding: 11, borderRadius: 8, border: "none", background: primaryBtn, color: primaryText, fontFamily: PJS, fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}>Save Activity</button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function FarmerDashboardPage() {
  return (
    <Suspense fallback={<div style={{ padding: 24 }}>Loading farmer dashboard…</div>}>
      <FarmerDashboardInner />
    </Suspense>
  );
}
