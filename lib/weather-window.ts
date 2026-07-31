/**
 * Timezone-safe helper to slice the next N hours from an Open-Meteo hourly forecast
 * starting from the current local forecast hour (not midnight index 0).
 */

export interface OpenMeteoHourly {
  time?: string[];
  precipitation_probability?: number[];
  wind_speed_10m?: number[];
  temperature_2m?: number[];
}

export interface HourlyWindowSlice {
  startIndex: number;
  times: string[];
  precipitationProbabilities: number[];
  windSpeeds: number[];
  temperatures: number[];
}

export function findCurrentHourIndex(hourlyTimes: string[] | undefined, currentTime: string | undefined): number {
  if (!hourlyTimes || hourlyTimes.length === 0) return 0;
  if (!currentTime) return 0;

  // Open-Meteo uses local ISO strings with timezone=auto:
  // current.time = "2026-12-27T14:30", hourly.time[i] = "2026-12-27T14:00"
  const hourPrefix = currentTime.slice(0, 13); // "YYYY-MM-DDTHH"
  const exactIdx = hourlyTimes.findIndex(t => t.slice(0, 13) === hourPrefix);
  if (exactIdx !== -1) return exactIdx;

  // Fallback: first hourly timestamp >= hourPrefix
  const nextIdx = hourlyTimes.findIndex(t => t.slice(0, 13) >= hourPrefix);
  return nextIdx !== -1 ? nextIdx : Math.max(0, hourlyTimes.length - 1);
}

export function getNextHoursSlice(
  hourly: OpenMeteoHourly | undefined,
  currentTime: string | undefined,
  count = 6
): HourlyWindowSlice {
  const startIndex = findCurrentHourIndex(hourly?.time, currentTime);
  const end = startIndex + Math.max(1, count);

  return {
    startIndex,
    times: (hourly?.time || []).slice(startIndex, end),
    precipitationProbabilities: (hourly?.precipitation_probability || []).slice(startIndex, end),
    windSpeeds: (hourly?.wind_speed_10m || []).slice(startIndex, end),
    temperatures: (hourly?.temperature_2m || []).slice(startIndex, end),
  };
}
