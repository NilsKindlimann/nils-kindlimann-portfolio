// Live-Wetter für Zürich über die Open-Meteo API (https://open-meteo.com, kein API-Key, Daten CC BY 4.0).
// Feste Koordinaten (kein Standort-Zugriff beim Besucher). Zeiten kommen als Zürcher Ortszeit ohne Offset zurück –
// deshalb wird immer mit `current.time` aus derselben Antwort verglichen, nie mit der Uhr des Besuchers.

const URL =
  'https://api.open-meteo.com/v1/forecast?latitude=47.3769&longitude=8.5417' +
  '&current=temperature_2m,apparent_temperature,weather_code,is_day,cloud_cover,precipitation,wind_speed_10m' +
  '&daily=sunrise,sunset&timezone=Europe%2FZurich&forecast_days=1';

const CACHE_KEY = 'weather-zh-v1';
const CACHE_MS = 15 * 60 * 1000;

// WMO-Wettercodes → deutscher Text und einer von sechs Zuständen für die Darstellung
const CODES = {
  0: ['Klar', 'clear'], 1: ['Überwiegend klar', 'clear'], 2: ['Teilweise bewölkt', 'cloudy'], 3: ['Bedeckt', 'overcast'],
  45: ['Nebel', 'fog'], 48: ['Reifnebel', 'fog'],
  51: ['Leichter Nieselregen', 'rain'], 53: ['Nieselregen', 'rain'], 55: ['Starker Nieselregen', 'rain'],
  56: ['Gefrierender Nieselregen', 'rain'], 57: ['Gefrierender Nieselregen', 'rain'],
  61: ['Leichter Regen', 'rain'], 63: ['Regen', 'rain'], 65: ['Starker Regen', 'rain'],
  66: ['Gefrierender Regen', 'rain'], 67: ['Gefrierender Regen', 'rain'],
  71: ['Leichter Schneefall', 'snow'], 73: ['Schneefall', 'snow'], 75: ['Starker Schneefall', 'snow'], 77: ['Schneegriesel', 'snow'],
  80: ['Regenschauer', 'rain'], 81: ['Regenschauer', 'rain'], 82: ['Starke Regenschauer', 'rain'],
  85: ['Schneeschauer', 'snow'], 86: ['Starke Schneeschauer', 'snow'],
  95: ['Gewitter', 'storm'], 96: ['Gewitter mit Hagel', 'storm'], 99: ['Gewitter mit Hagel', 'storm'],
};

const minutesOf = (iso) => {
  const t = iso.split('T')[1] ?? '00:00';
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

function parse(j) {
  const c = j.current;
  const [text, state] = CODES[c.weather_code] ?? ['Unbekannt', 'cloudy'];
  return {
    ok: true,
    temp: Math.round(c.temperature_2m),
    feels: Math.round(c.apparent_temperature),
    wind: Math.round(c.wind_speed_10m),
    cloud: c.cloud_cover / 100,
    precipitation: c.precipitation,
    isDay: c.is_day === 1,
    code: c.weather_code,
    text,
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
    ok: false, temp: null, text: 'Keine Live-Daten', state: 'cloudy', cloud: 0.6,
    minutes, sunrise: 8 * 60, sunset: 16 * 60 + 40, isDay: minutes > 480 && minutes < 1000,
    fetchedAt: Date.now(),
  };
}

export async function fetchWeather() {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null');
    if (cached && Date.now() - cached.fetchedAt < CACHE_MS) return cached;
  } catch { /* Cache defekt → neu laden */ }

  const ctrl = new AbortController();
  const timeout = setTimeout(() => ctrl.abort(), 6000);
  try {
    const r = await fetch(URL, { signal: ctrl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const w = parse(await r.json());
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(w)); } catch { /* privater Modus */ }
    return w;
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
