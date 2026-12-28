// Live-Wetter für Zürich über die Open-Meteo API (https://open-meteo.com, kein API-Key, Daten CC BY 4.0).
// Feste Koordinaten (kein Standort-Zugriff beim Besucher). Zeiten kommen als Zürcher Ortszeit ohne Offset zurück –
// deshalb wird immer mit `current.time` aus derselben Antwort verglichen, nie mit der Uhr des Besuchers.
import { tr } from './i18n.js';

const URL =
  'https://api.open-meteo.com/v1/forecast?latitude=47.3769&longitude=8.5417' +
  '&current=temperature_2m,apparent_temperature,weather_code,is_day,cloud_cover,precipitation,wind_speed_10m' +
  '&daily=sunrise,sunset&timezone=Europe%2FZurich&forecast_days=1';

const CACHE_KEY = 'weather-zh-v1';
const CACHE_MS = 15 * 60 * 1000;

// WMO-Wettercodes → einer von sechs Zuständen für die Darstellung. Die Namen dazu stehen in src/lang/<code>/weather.js.
const CODES = {
  0: 'clear', 1: 'clear', 2: 'cloudy', 3: 'overcast',
  45: 'fog', 48: 'fog',
  51: 'rain', 53: 'rain', 55: 'rain', 56: 'rain', 57: 'rain',
  61: 'rain', 63: 'rain', 65: 'rain', 66: 'rain', 67: 'rain',
  71: 'snow', 73: 'snow', 75: 'snow', 77: 'snow',
  80: 'rain', 81: 'rain', 82: 'rain', 85: 'snow', 86: 'snow',
  95: 'storm', 96: 'storm', 99: 'storm',
};

const minutesOf = (iso) => {
  const t = iso.split('T')[1] ?? '00:00';
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

function parse(j) {
  const c = j.current;
  const state = CODES[c.weather_code] ?? 'cloudy';
  return {
    ok: true,
    temp: Math.round(c.temperature_2m),
    feels: Math.round(c.apparent_temperature),
    wind: Math.round(c.wind_speed_10m),
    cloud: c.cloud_cover / 100,
    precipitation: c.precipitation,
    isDay: c.is_day === 1,
    code: c.weather_code,
    state,
    minutes: minutesOf(c.time), // Zürcher Ortszeit in Minuten seit Mitternacht
    sunrise: minutesOf(j.daily.sunrise[0]),
    sunset: minutesOf(j.daily.sunset[0]),
    sunriseText: j.daily.sunrise[0].split('T')[1],
    sunsetText: j.daily.sunset[0].split('T')[1],
    fetchedAt: Date.now(),
  };
}

// Fallback ohne API: Zürcher Uhrzeit aus dem Browser (Intl), Dezember-Sonnenzeiten, bewölkt
export function fallbackWeather() {
  const parts = new Intl.DateTimeFormat('de-CH', { timeZone: 'Europe/Zurich', hour: '2-digit', minute: '2-digit', hour12: false })
    .formatToParts(new Date());
  const h = Number(parts.find((p) => p.type === 'hour').value);
  const m = Number(parts.find((p) => p.type === 'minute').value);
  const minutes = h * 60 + m;
  return {
    ok: false, temp: null, text: tr('weather.none'), state: 'cloudy', cloud: 0.6,
    minutes, sunrise: 8 * 60, sunset: 16 * 60 + 40, isDay: minutes > 480 && minutes < 1000,
    fetchedAt: Date.now(),
  };
}

// Der Name kommt erst hier dazu: im Zwischenspeicher liegt nur der Code, so bleibt er beim Sprachwechsel richtig.
const named = (w) => ({ ...w, text: tr(CODES[w.code] ? `weather.${w.code}` : 'weather.unknown') });

export async function fetchWeather() {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null');
    if (cached && Date.now() - cached.fetchedAt < CACHE_MS) return named(cached);
  } catch { /* Cache defekt → neu laden */ }

  const ctrl = new AbortController();
  const timeout = setTimeout(() => ctrl.abort(), 6000);
  try {
    const r = await fetch(URL, { signal: ctrl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const w = parse(await r.json());
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(w)); } catch { /* privater Modus */ }
    return named(w);
  } finally {
    clearTimeout(timeout);
  }
}

// Aktuelle Minute in Zürich, fortgeschrieben seit dem Abruf
export const nowMinutes = (w) => (w.minutes + (Date.now() - w.fetchedAt) / 60000) % 1440;

// Tageslicht 0 (Nacht) … 1 (Tag), weicher Übergang ±45 min um Sonnenauf-/untergang
export function daylight(w) {
  const t = nowMinutes(w);
  const ramp = (x) => Math.min(1, Math.max(0, x));
  return Math.min(ramp((t - w.sunrise + 45) / 90), ramp((w.sunset + 45 - t) / 90));
}

// Dämmerung 0 … 1: am stärksten genau bei Sonnenauf-/untergang, ±70 min
export function dusk(w) {
  const t = nowMinutes(w);
  const dist = Math.min(Math.abs(t - w.sunrise), Math.abs(t - w.sunset));
  return Math.max(0, 1 - dist / 70);
}
