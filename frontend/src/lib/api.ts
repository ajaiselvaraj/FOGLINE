import type { Account } from '../types/fogline';

const API_BASE = '/api';

export const FALLBACK_ACCOUNTS: Account[] = [
  { id: 'usr-land-1', username: 'land_cmd', display_name: 'Col. R. Vance', role: 'LAND', domain: 'Land Operations', callsign: 'SENTINEL-GROUND' },
  { id: 'usr-air-1', username: 'air_cmd', display_name: 'Wg Cdr. A. Sterling', role: 'AIR', domain: 'Air & Space', callsign: 'EAGLE-EYE' },
  { id: 'usr-cyber-1', username: 'cyber_cmd', display_name: 'Maj. K. Chen', role: 'CYBER', domain: 'Cyber & EW', callsign: 'CIPHER-SIX' },
  { id: 'usr-inst-1', username: 'instructor', display_name: 'Brig. M. Thorne', role: 'INSTRUCTOR', domain: 'Exercise Control (EXCON)', callsign: 'EXCON-ACTUAL' },
];

export async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    throw new Error(`API error ${res.status}`);
  }
  return res.json();
}
