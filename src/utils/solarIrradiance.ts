import { PAKISTAN_CITIES } from '../engine/energyEngine';

export interface LiveIrradianceResult {
  city: string;
  peakSunHours: number;
  isLive: boolean;
  source: 'Open-Meteo' | 'Open-Meteo (Cached)' | 'Static Fallback';
  updatedAt: string;
}

const CITY_COORDS: Record<string, { lat: number; lon: number }> = {
  Lahore: { lat: 31.5204, lon: 74.3587 },
  Karachi: { lat: 24.8607, lon: 67.0011 },
  Islamabad: { lat: 33.6844, lon: 73.0479 },
  Multan: { lat: 30.1575, lon: 71.5249 },
  Faisalabad: { lat: 31.4504, lon: 73.135 },
  Peshawar: { lat: 34.0151, lon: 71.5249 },
  Quetta: { lat: 30.1798, lon: 66.975 },
};

const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

export async function fetchCitySolarIrradiance(city: string): Promise<LiveIrradianceResult> {
  const staticHours = (PAKISTAN_CITIES[city] || PAKISTAN_CITIES.Lahore).peakSunHours;
  const coords = CITY_COORDS[city] || CITY_COORDS.Lahore;
  const cacheKey = `gridwise_irradiance_${city.toLowerCase()}`;

  // 1. Check fresh localStorage cache
  try {
    const raw = localStorage.getItem(cacheKey);
    if (raw) {
      const parsed = JSON.parse(raw) as { peakSunHours: number; timestamp: number; updatedAt: string };
      if (Date.now() - parsed.timestamp < CACHE_TTL_MS && parsed.peakSunHours > 1) {
        return {
          city,
          peakSunHours: parsed.peakSunHours,
          isLive: true,
          source: 'Open-Meteo (Cached)',
          updatedAt: parsed.updatedAt,
        };
      }
    }
  } catch {
    // ignore storage errors
  }

  // 2. Fetch live solar radiation from Open-Meteo
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}&daily=shortwave_radiation_sum&timezone=auto&forecast_days=3`;
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`Open-Meteo HTTP ${resp.status}`);
    const json = await resp.json();
    const sums: number[] = json?.daily?.shortwave_radiation_sum;

    if (Array.isArray(sums) && sums.length > 0) {
      const avgMj = sums.reduce((s, v) => s + Number(v || 0), 0) / sums.length;
      // 1 kWh/m^2 = 3.6 MJ/m^2 -> Peak Sun Hours
      const livePsh = Number(Math.max(2.5, Math.min(7.5, avgMj / 3.6)).toFixed(2));
      const updatedAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      try {
        localStorage.setItem(
          cacheKey,
          JSON.stringify({ peakSunHours: livePsh, timestamp: Date.now(), updatedAt })
        );
      } catch {
        // ignore quota errors
      }

      return {
        city,
        peakSunHours: livePsh,
        isLive: true,
        source: 'Open-Meteo',
        updatedAt,
      };
    }
  } catch {
    // Offline fallback
  }

  return {
    city,
    peakSunHours: staticHours,
    isLive: false,
    source: 'Static Fallback',
    updatedAt: 'Offline',
  };
}
