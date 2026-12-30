import type { Account } from '../types/fogline';

const RAW_API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
export const API_BASE = RAW_API_BASE ? RAW_API_BASE.replace(/\/$/, '') : '/api';

export function getWsUrl(exerciseId: string, role: string): string {
  if (RAW_API_BASE && /^https?:\/\//i.test(RAW_API_BASE)) {
    const u = new URL(RAW_API_BASE);
    const proto = u.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${u.host}/ws/${exerciseId}/${role}`;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws/${exerciseId}/${role}`;
}

export const FALLBACK_ACCOUNTS: Account[] = [
  { id: 'usr-land-1', username: 'land_cmd', display_name: 'Col. R. Vance', role: 'LAND', domain: 'Land Operations', callsign: 'SENTINEL-GROUND' },
  { id: 'usr-air-1', username: 'air_cmd', display_name: 'Wg Cdr. A. Sterling', role: 'AIR', domain: 'Air & Space', callsign: 'EAGLE-EYE' },
  { id: 'usr-cyber-1', username: 'cyber_cmd', display_name: 'Maj. K. Chen', role: 'CYBER', domain: 'Cyber & EW', callsign: 'CIPHER-SIX' },
  { id: 'usr-inst-1', username: 'instructor', display_name: 'Brig. M. Thorne', role: 'INSTRUCTOR', domain: 'Exercise Control (EXCON)', callsign: 'EXCON-ACTUAL' },
];

export async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    let detail = `API error ${res.status}`;
    try {
      const body = await res.json();
      if (body?.detail) detail = String(body.detail);
    } catch {
      // ignore non-json error body
    }
    throw new Error(detail);
  }
  return res.json();
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function getInitials(name: string): string {
  const cleaned = name.replace(/\b(Col|Wg|Cdr|Maj|Brig|Lt|Gen|Capt|Dr)\.?/gi, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'FL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
