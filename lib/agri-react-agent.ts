import type { NLPAnalysisResult } from "./nlp-engine";
import { getNextHoursSlice } from "./weather-window";

export interface ReActToolResult {
  tool: "checkSprayWindow" | "getBestMandi" | "scheduleReminder";
  title: string;
  summary: string;
  route?: string;
}

export interface SuggestedCalendarReminder {
  title: string;
  description: string;
  daysFromNow: number;
  hourOfDay: number;
}

export interface AgriReActOutput {
  toolResults: ReActToolResult[];
  calendarReminder?: SuggestedCalendarReminder;
  contextNote: string;
}

/**
 * Runs live agronomic tools based on the detected NLP intent so Agri-Voice
 * grounds its answers in real-time weather and market telemetry.
 */
export async function runAgriReActTools(
  nlp: NLPAnalysisResult,
  opts: { lat?: number; lon?: number; locationLabel?: string }
): Promise<AgriReActOutput> {
  const lat = opts.lat ?? 19.9975;
  const lon = opts.lon ?? 73.7898;
  const toolResults: ReActToolResult[] = [];
  let calendarReminder: SuggestedCalendarReminder | undefined;
  const notes: string[] = [];

  if (nlp.intent === "WEATHER_AND_SPRAY_SAFETY" || nlp.intent === "DIAGNOSIS_AND_TREATMENT") {
    try {
      const res = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,wind_speed_10m&hourly=precipitation_probability,wind_speed_10m&forecast_days=2&timezone=auto`,
        { signal: AbortSignal.timeout(4500) }
      );
      if (res.ok) {
        const json = await res.json();
        const window6h = getNextHoursSlice(json.hourly, json.current?.time, 6);
        const probs: number[] = window6h.precipitationProbabilities;
        const winds: number[] = window6h.windSpeeds;
        const maxRain = probs.length ? Math.max(...probs) : 0;
        const maxWind = winds.length ? Math.max(...winds) : 0;
        const safe = maxRain < 35 && maxWind < 15;
        const summary = safe
          ? `Spray Window CLEAR (next 6h max rain ${maxRain}%, wind ${maxWind} km/h).`
          : `HOLD SPRAY (next 6h rain probability ${maxRain}%, wind ${maxWind} km/h).`;
        toolResults.push({
          tool: "checkSprayWindow",
          title: "Live 6h Spray Window Check",
          summary,
          route: "/app/weather",
        });
        notes.push(summary);
      }
    } catch {
      // Skip live weather tool if offline
    }
  }

  if (nlp.intent === "DIAGNOSIS_AND_TREATMENT") {
    const crop = nlp.entities.crops[0] || "Crop";
    calendarReminder = {
      title: `AgriGuard: Repeat ${crop} Spray Inspection`,
      description: `Check ${crop} foliage and repeat organic/chemical spray if needed. Verify 6h rain forecast first.`,
      daysFromNow: 7,
      hourOfDay: 7,
    };
    toolResults.push({
      tool: "scheduleReminder",
      title: "7-Day Follow-Up Reminder Ready",
      summary: `Add a calendar reminder to inspect ${crop} foliage in 7 days.`,
      route: "/app/scanner",
    });
  }

  if (nlp.intent === "IRRIGATION_AND_WATER") {
    const crop = nlp.entities.crops[0] || "Crop";
    calendarReminder = {
      title: `AgriGuard: ${crop} Drip Irrigation Cycle`,
      description: `Run scheduled FAO-56 drip irrigation cycle for ${crop}.`,
      daysFromNow: 1,
      hourOfDay: 6,
    };
    toolResults.push({
      tool: "scheduleReminder",
      title: "Morning Drip Schedule Ready",
      summary: `Schedule tomorrow 6:00 AM drip irrigation reminder for ${crop}.`,
      route: "/app/irrigation",
    });
  }

  if (nlp.intent === "MARKET_PRICE_AND_MANDI") {
    const crop = nlp.entities.crops[0] || "Tomato";
    const summary = `Compare ${crop} net realization across nearby APMCs after transport costs in Mandi-Pro.`;
    toolResults.push({
      tool: "getBestMandi",
      title: `Mandi-Pro Arbitrage (${crop})`,
      summary,
      route: "/app/markets",
    });
    notes.push(summary);
  }

  return {
    toolResults,
    calendarReminder,
    contextNote: notes.join(" "),
  };
}
