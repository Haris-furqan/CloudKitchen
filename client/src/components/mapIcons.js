/**
 * components/mapIcons.js  -  Ashir
 * Marker icons drawn with HTML/SVG (L.divIcon), so there are no image files
 * and no Vite "broken default marker icon" problem.
 */
import L from 'leaflet';

export const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const TILE_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

// Islamabad
export const DEFAULT_CENTER = { lat: 33.6844, lng: 73.0479 };

/** Teardrop pin: the customer's door. */
export function customerIcon() {
  return L.divIcon({
    className: '',
    iconSize: [30, 40],
    iconAnchor: [15, 40],
    html: `
      <svg width="30" height="40" viewBox="0 0 30 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M15 1C7.3 1 1 7.2 1 14.8 1 25 15 39 15 39s14-14 14-24.2C29 7.2 22.7 1 15 1z"
              fill="#0f172a" stroke="#ffffff" stroke-width="2"/>
        <circle cx="15" cy="15" r="5.5" fill="#fcd34d"/>
      </svg>`,
  });
}

/** Round badge with a scooter: the rider. */
export function riderIcon() {
  return L.divIcon({
    className: '',
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    html: `
      <div style="width:36px;height:36px;border-radius:9999px;background:#0f766e;border:3px solid #ffffff;
                  box-shadow:0 1px 4px rgba(15,23,42,.45);display:flex;align-items:center;justify-content:center;
                  font-size:18px;line-height:1;" aria-hidden="true">🛵</div>`,
  });
}

export const isCoord = (v) => typeof v === 'number' && Number.isFinite(v);
export const validPoint = (p) => !!p && isCoord(Number(p.lat)) && isCoord(Number(p.lng)) && p.lat !== null && p.lng !== null;
