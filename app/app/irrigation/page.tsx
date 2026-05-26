"use client";

import { useState, useEffect } from "react";
import { 
  Droplets, Sun, Wind, Gauge, Clock, Zap, 
  CheckCircle, Play, Pause, RefreshCw, AlertCircle, ShieldCheck, CalendarPlus
} from "lucide-react";
import { useAuth, useTheme } from "@/lib/context";
import { db } from "@/lib/db";
import { resolveUserCoords } from "@/lib/geo";
import { downloadIcsEvent } from "@/lib/calendar-export";
import { calculateIrrigationRequirement, type DataSourceStatus, type SoilCategory } from "@/lib/agri-calculations";
import { PJS, MRP, shadow } from "@/lib/ds";
import { toast } from "sonner";

export default function SmartIrrigationPage() {
  const { d, isDark } = useTheme();
  const { user } = useAuth();

  const [crop, setCrop] = useState("Tomato");
  const [cropAgeDays, setCropAgeDays] = useState(45); // Vegetative/Flowering stage
  const [soilType, setSoilType] = useState<SoilCategory>("Black Cotton (Clayey)");
  const [farmAcres, setFarmAcres] = useState(2.5);
  const [drippersPerAcre, setDrippersPerAcre] = useState(2400);
  const [dripDripperDischargeLph, setDripDripperDischargeLph] = useState(4); // L/h per emitter
  const [dataSource, setDataSource] = useState<DataSourceStatus>("baseline_fallback");

  // Real-time Weather Telemetry for Evapotranspiration
  const [weatherData, setWeatherData] = useState<{
    temp: number;
    humidity: number;
    windSpeed: number;
    solarRadiationMj: number;
    et0MmPerDay: number;
  }>({
    temp: 29,
    humidity: 48,
    windSpeed: 8.5,
    solarRadiationMj: 18.2,
    et0MmPerDay: 4.8 // 4.8 mm/day reference ET
  });

  const [isRunningDrip, setIsRunningDrip] = useState(false);
  const [timerMinutesLeft, setTimerMinutesLeft] = useState(38);
  const [dischargedLiters, setDischargedLiters] = useState(0);
  const [soilMoisture, setSoilMoisture] = useState(32);
  const [energyConsumed, setEnergyConsumed] = useState(0);
  const [pressure, setPressure] = useState(0);




  const calc = calculateIrrigationRequirement({
    crop,
    cropAgeDays,
    soilType,
    farmAcres,
    et0MmPerDay: weatherData.et0MmPerDay,
    drippersPerAcre,
    emitterDischargeLph: dripDripperDischargeLph,
    dataSource,
  });

  const cropWaterRequirementMm = calc.etCMmPerDay;
  const totalFarmLiters = calc.totalFarmLiters;
  const recommendedMinutes = calc.recommendedMinutes;
  const waterSavedLiters = calc.waterSavedLiters;
  const electricityUnitsSaved = calc.electricityUnitsSavedKwh.toFixed(1);

  // Fetch live weather & FAO-56 ET0 using browser GPS when available
  useEffect(() => {
    async function fetchForCoords(lat: number, lon: number) {
      try {
        const res = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m&daily=et0_fao_evapotranspiration&timezone=auto`
        );
        if (res.ok) {
          const json = await res.json();
          const current = json.current || {};
          const temp = current.temperature_2m ?? 29;
          const hum = current.relative_humidity_2m ?? 48;
          const wind = current.wind_speed_10m ?? 8.5;
          const apiEt0 = json.daily?.et0_fao_evapotranspiration?.[0];
          const computedEt0 =
            typeof apiEt0 === "number" && apiEt0 > 0
              ? Number(apiEt0.toFixed(1))
              : Number(((0.0023 * (temp + 17.8) * Math.sqrt(Math.max(2, 38 - temp)) * (1 - hum / 100) * 8) + 2.5).toFixed(1));

          setWeatherData({
            temp,
            humidity: hum,
            windSpeed: wind,
            solarRadiationMj: 18.5,
            et0MmPerDay: Math.max(2.0, Math.min(9.0, computedEt0)),
          });
          setDataSource(typeof apiEt0 === "number" && apiEt0 > 0 ? "live_open_meteo" : "baseline_fallback");
        }
      } catch {
        setDataSource("baseline_fallback");
      }
    }

    const fallback = resolveUserCoords(user?.district, user?.state);
    if (typeof navigator !== "undefined" && "geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        pos => fetchForCoords(pos.coords.latitude, pos.coords.longitude),
        () => fetchForCoords(fallback.lat, fallback.lon),
        { timeout: 5000 }
      );
    } else {
      fetchForCoords(fallback.lat, fallback.lon);
    }
  }, [user?.district, user?.state]);

  // Live drip telemetry simulation loop
  useEffect(() => {
    if (!isRunningDrip) {
      setPressure(0);
      return;
    }

    setPressure(2.3);
    const interval = setInterval(() => {
      setDischargedLiters(l => {
        const next = l + 22; // +22 liters per second
        if (next >= totalFarmLiters) {
          setIsRunningDrip(false);
          db.logIrrigation({
            user_id: user?.id || null,
            crop,
            farmAcres,
            litersApplied: totalFarmLiters,
            durationMinutes: recommendedMinutes,
          });
          toast.success(`💧 Drip cycle completed! ${totalFarmLiters.toLocaleString()} Liters logged to your Farm Records.`);
          return totalFarmLiters;
        }
        return next;
      });
      setSoilMoisture(m => Math.min(62, +(m + 0.65).toFixed(1)));
      setEnergyConsumed(e => +(e + 0.015).toFixed(3));
      setPressure(p => +(2.1 + Math.random() * 0.3).toFixed(1));
      setTimerMinutesLeft(t => (t > 0 ? t - 1 : 0));
    }, 1000);

    return () => clearInterval(interval);
  }, [isRunningDrip, totalFarmLiters, crop, farmAcres, user?.id]);

  // Sync initial recommended minutes to countdown timer when not running
  useEffect(() => {
    if (!isRunningDrip) {
      setTimerMinutesLeft(recommendedMinutes);
    }
  }, [recommendedMinutes, isRunningDrip]);

  return (
    <div>
      {/* Header Banner */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 12px", borderRadius: 999, background: "rgba(67,100,100,0.1)", border: "1px solid rgba(67,100,100,0.25)", marginBottom: 8 }}>
          <Droplets size={13} color="#436464" />
          <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: "#436464", textTransform: "uppercase", letterSpacing: "0.08em" }}>
            Breakthrough: FAO-56 Smart Evapotranspiration Drip Ledger
          </span>
        </div>
        <h1 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 26, color: d.text, margin: "0 0 6px" }}>
          💧 AI Drip Irrigation & Evapotranspiration Ledger
        </h1>
        <p style={{ fontFamily: MRP, fontSize: 14, color: d.textMuted, margin: 0 }}>
          Precision watering schedule computed from FAO-56 evapotranspiration (ET₀), soil-specific application efficiency, and your actual emitter spacing/discharge.
        </p>
      </div>

      {/* Live Atmospheric Telemetry */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12, marginBottom: 20 }}>
        {[
          { label: "Reference ET (ET₀)", val: `${weatherData.et0MmPerDay} mm/day`, desc: dataSource === "live_open_meteo" ? "Live Open-Meteo FAO-56" : "Offline baseline fallback", icon: Sun, col: "#c4501a" },
          { label: "Crop Water Need (ET_c)", val: `${cropWaterRequirementMm} mm/day`, desc: `Kc: ${calc.cropKc} · ${calc.stageLabel}`, icon: Droplets, col: "#436464" },
          { label: "Ambient Temp", val: `${weatherData.temp}°C`, desc: `Humidity: ${weatherData.humidity}%`, icon: Sun, col: "#8b5e3c" },
          { label: "Wind Velocity", val: `${weatherData.windSpeed} km/h`, desc: "Calm surface drift", icon: Wind, col: "#456348" },
        ].map((kpi, idx) => (
          <div key={idx} style={{ padding: "14px 16px", borderRadius: 14, background: d.card, border: `1px solid ${d.border}`, boxShadow: shadow(isDark, 1) }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <span style={{ fontFamily: MRP, fontSize: 11, color: d.textMuted }}>{kpi.label}</span>
              <kpi.icon size={15} color={kpi.col} />
            </div>
            <p style={{ fontFamily: PJS, fontWeight: 900, fontSize: 20, color: kpi.col, margin: "0 0 2px" }}>{kpi.val}</p>
            <p style={{ fontFamily: MRP, fontSize: 10, color: d.textMuted, margin: 0 }}>{kpi.desc}</p>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
        
        {/* Left: Interactive Field Configuration */}
        <div style={{ background: d.card, border: `1px solid ${d.border}`, borderRadius: 16, padding: 20, boxShadow: shadow(isDark, 1) }}>
          <h3 style={{ fontFamily: PJS, fontWeight: 800, fontSize: 16, color: d.text, margin: "0 0 14px" }}>
            Field & Soil Moisture Parameters
          </h3>

          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div>
              <label style={{ fontFamily: MRP, fontWeight: 700, fontSize: 12, color: d.textMuted }}>Select Crop & Plot</label>
              <select value={crop} onChange={e => setCrop(e.target.value)} style={{ width: "100%", padding: "9px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgMuted, color: d.text, fontFamily: MRP, fontSize: 13, marginTop: 4 }}>
                <option>Tomato</option>
                <option>Onion</option>
                <option>Wheat</option>
                <option>Chilli</option>
                <option>Grapes</option>
              </select>
            </div>

            <div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                <label style={{ fontFamily: MRP, fontWeight: 700, fontSize: 12, color: d.textMuted }}>Crop Age from Sowing</label>
                <span style={{ fontFamily: PJS, fontWeight: 800, fontSize: 14, color: "#436464" }}>
                  {cropAgeDays} Days ({cropAgeDays < 20 ? "Initial" : cropAgeDays < 60 ? "Flowering" : "Maturity"})
                </span>
              </div>
              <input type="range" min={10} max={120} value={cropAgeDays} onChange={e => setCropAgeDays(+e.target.value)} style={{ width: "100%", accentColor: "#436464" }} />
            </div>

            <div>
              <label style={{ fontFamily: MRP, fontWeight: 700, fontSize: 12, color: d.textMuted }}>Soil Texture Classification</label>
              <select value={soilType} onChange={e => setSoilType(e.target.value as any)} style={{ width: "100%", padding: "9px 12px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgMuted, color: d.text, fontFamily: MRP, fontSize: 13, marginTop: 4 }}>
                <option value="Black Cotton (Clayey)">Black Cotton (Clayey) — High Moisture Retention</option>
                <option value="Red Loamy">Red Loamy — Medium Retention</option>
                <option value="Sandy Loam">Sandy Loam — Fast Drainage</option>
              </select>
            </div>

            <div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                <label style={{ fontFamily: MRP, fontWeight: 700, fontSize: 12, color: d.textMuted }}>Plot Area Under Drip</label>
                <span style={{ fontFamily: PJS, fontWeight: 800, fontSize: 14, color: "#436464" }}>{farmAcres} Acres</span>
              </div>
              <input type="range" min={0.5} max={10} step={0.5} value={farmAcres} onChange={e => setFarmAcres(+e.target.value)} style={{ width: "100%", accentColor: "#436464" }} />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div>
                <label style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted }}>Emitters / Acre</label>
                <input type="number" min={100} max={20000} step={100} value={drippersPerAcre} onChange={e => setDrippersPerAcre(Number(e.target.value) || 100)} style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgMuted, color: d.text, fontFamily: MRP, fontSize: 13, marginTop: 4, boxSizing: "border-box" }} />
              </div>
              <div>
                <label style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted }}>Emitter Flow (L/h)</label>
                <input type="number" min={0.5} max={32} step={0.5} value={dripDripperDischargeLph} onChange={e => setDripDripperDischargeLph(Number(e.target.value) || 0.5)} style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${d.border}`, background: d.bgMuted, color: d.text, fontFamily: MRP, fontSize: 13, marginTop: 4, boxSizing: "border-box" }} />
              </div>
            </div>
          </div>
        </div>

        {/* Right: AI Smart Irrigation Action & Timer */}
        <div style={{ background: isRunningDrip ? "linear-gradient(135deg, rgba(69,99,72,0.12) 0%, rgba(67,100,100,0.06) 100%)" : "linear-gradient(135deg, rgba(67,100,100,0.12) 0%, rgba(69,99,72,0.06) 100%)", border: isRunningDrip ? "2px solid #456348" : "1.5px solid rgba(67,100,100,0.3)", borderRadius: 16, padding: 22, boxShadow: shadow(isDark, 1), display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          {isRunningDrip ? (
            /* Running Drip Telemetry Dashboard */
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <span style={{ fontFamily: MRP, fontWeight: 800, fontSize: 10, color: "#456348", background: "rgba(69,99,72,0.15)", padding: "3px 10px", borderRadius: 4, textTransform: "uppercase", display: "flex", alignItems: "center", gap: 5 }}>
                  <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#456348", display: "inline-block", animation: "pulse 1s infinite" }} />
                  Drip Pump Active
                </span>
                <span style={{ fontFamily: MRP, fontWeight: 700, fontSize: 11, color: d.textMuted }}>
                  Pressure: {pressure} bar
                </span>
              </div>

              {/* Animated SVG */}
              <svg width="60" height="50" viewBox="0 0 60 50" style={{ margin: "0 auto 10px", display: "block" }}>
                <path d="M 30,5 C 30,5 22,17 22,25 C 22,30 25.5,33 30,33 C 34.5,33 38,30 38,25 C 38,17 30,5 30,5 Z" fill="#436464" opacity="0.25" />
                <path d="M 30,33 L 30,45 M 30,36 L 22,41 M 30,39 L 38,44" stroke="#8b5e3c" strokeWidth="2" strokeLinecap="round" />
                <circle cx="30" cy="10" r="3" fill="#436464">
                  <animate attributeName="cy" values="10;32;10" dur="1s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0.2;1;0.2" dur="1s" repeatCount="indefinite" />
                </circle>
              </svg>

              <h2 style={{ fontFamily: PJS, fontWeight: 900, fontSize: 20, color: d.text, margin: "0 0 14px", textAlign: "center" }}>
                Watering Crop {crop}
              </h2>

              <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 18 }}>
                {/* Liters progress */}
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontFamily: MRP, marginBottom: 3, color: d.textSub }}>
                    <span>Water Discharged:</span>
                    <strong>{dischargedLiters} / {totalFarmLiters} Liters</strong>
                  </div>
                  <div style={{ width: "100%", height: 6, borderRadius: 999, background: d.bgMuted, overflow: "hidden" }}>
                    <div style={{ width: `${(dischargedLiters / totalFarmLiters) * 100}%`, height: "100%", background: "#456348", borderRadius: 999 }} />
                  </div>
                </div>

                {/* Soil Moisture progress */}
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontFamily: MRP, marginBottom: 3, color: d.textSub }}>
                    <span>Target Soil Moisture:</span>
                    <strong>{soilMoisture}% / 62%</strong>
                  </div>
                  <div style={{ width: "100%", height: 6, borderRadius: 999, background: d.bgMuted, overflow: "hidden" }}>
                    <div style={{ width: `${(soilMoisture / 62) * 100}%`, height: "100%", background: "#436464", borderRadius: 999 }} />
                  </div>
                </div>

                {/* Other stats row */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, padding: 10, borderRadius: 8, background: d.bgAlt, border: `1px solid ${d.border}` }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                    <Zap size={13} color="#c4501a" />
                    <div>
                      <p style={{ fontFamily: MRP, fontSize: 10, color: d.textMuted, margin: 0 }}>Energy Used</p>
                      <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 12, color: d.text, margin: 0 }}>{energyConsumed} kWh</p>
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                    <Clock size={13} color="#436464" />
                    <div>
                      <p style={{ fontFamily: MRP, fontSize: 10, color: d.textMuted, margin: 0 }}>Est. Time Left</p>
                      <p style={{ fontFamily: PJS, fontWeight: 700, fontSize: 12, color: d.text, margin: 0 }}>{timerMinutesLeft} min</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Inactive Prescription Details */
            <div>
              <span style={{ fontFamily: MRP, fontWeight: 800, fontSize: 11, color: "#436464", background: "rgba(67,100,100,0.15)", padding: "3px 10px", borderRadius: 4, textTransform: "uppercase" }}>
                Today's Optimal Irrigation Prescription
              </span>

              <h2 style={{ fontFamily: PJS, fontWeight: 900, fontSize: 24, color: d.text, margin: "10px 0 4px" }}>
                Run Drip for {recommendedMinutes} Minutes
              </h2>
              <p style={{ fontFamily: MRP, fontSize: 13, color: d.textSub, margin: "0 0 16px" }}>
                Optimal Time: <strong>6:00 AM – 7:30 AM</strong> (Zero evaporation loss window)
              </p>

              <div style={{ padding: "14px 16px", borderRadius: 12, background: d.card, border: `1px solid ${d.border}`, marginBottom: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontFamily: MRP, marginBottom: 4 }}>
                  <span>Daily Water Requirement:</span>
                  <strong>{totalFarmLiters.toLocaleString("en-IN")} Liters</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontFamily: MRP, marginBottom: 4 }}>
                  <span>Water Saved vs Flood ({calc.waterSavingsPct}%):</span>
                  <strong style={{ color: "#456348" }}>+{waterSavedLiters.toLocaleString("en-IN")} Liters</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontFamily: MRP, marginBottom: 6 }}>
                  <span>Pump Electricity Saved:</span>
                  <strong style={{ color: "#c4501a" }}>{electricityUnitsSaved} kWh Units</strong>
                </div>
                <div style={{ borderTop: `1px solid ${d.border}`, paddingTop: 6, fontSize: 11.5, fontFamily: MRP, color: d.textMuted }}>
                  Uncertainty range: <strong>{calc.uncertaintyRangeLiters[0].toLocaleString("en-IN")} – {calc.uncertaintyRangeLiters[1].toLocaleString("en-IN")} L</strong> · {calc.methodology}
                </div>
              </div>
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <button 
              onClick={() => setIsRunningDrip(!isRunningDrip)}
              style={{ 
                width: "100%", 
                padding: "13px", 
                borderRadius: 10, 
                background: isRunningDrip ? "#ba1a1a" : "#436464", 
                color: "#fff", 
                border: "none", 
                fontFamily: PJS, 
                fontWeight: 800, 
                fontSize: 14, 
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                boxShadow: "0 4px 15px rgba(67,100,100,0.3)"
              }}
            >
              {isRunningDrip ? <Pause size={17} /> : <Play size={17} />}
              {isRunningDrip ? `Stop Drip Pump (${timerMinutesLeft} min left)` : `Start Drip Cycle (${recommendedMinutes} min)`}
            </button>
            <button
              type="button"
              onClick={() => {
                const tomorrow = new Date();
                tomorrow.setDate(tomorrow.getDate() + 1);
                tomorrow.setHours(6, 0, 0, 0);
                downloadIcsEvent({
                  title: `AgriGuard Drip Cycle: ${crop} (${recommendedMinutes} min)`,
                  description: `FAO-56 target: ${totalFarmLiters} L across ${farmAcres} acres (${soilType}).`,
                  location: user?.district || undefined,
                  startDate: tomorrow,
                  durationMinutes: recommendedMinutes,
                }, `agriguard-drip-${crop.toLowerCase()}.ics`);
              }}
              style={{ width: "100%", padding: "9px 12px", borderRadius: 9, border: `1px solid ${d.border}`, background: d.card, color: d.text, fontFamily: PJS, fontWeight: 700, fontSize: 12, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}
            >
              <CalendarPlus size={14} /> Schedule Tomorrow 6:00 AM Drip (.ics)
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
