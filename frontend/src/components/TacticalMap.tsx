import React, { useEffect, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

interface MapMarker {
  id: string;
  lng: number;
  lat: number;
  label: string;
  domain: string;
}

interface TacticalMapProps {
  center?: [number, number];
  markers: MapMarker[];
}

export const TacticalMap: React.FC<TacticalMapProps> = ({
  center = [14.5, 52.33],
  markers,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRefs = useRef<maplibregl.Marker[]>([]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    // Offline-first dark tactical grid style (no external tile server required)
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        sources: {},
        layers: [
          {
            id: 'background',
            type: 'background',
            paint: { 'background-color': '#0A1220' },
          },
        ],
      },
      center,
      zoom: 10.5,
      attributionControl: false,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-right');
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markerRefs.current.forEach((m) => m.remove());
    markerRefs.current = [];

    const domainColor: Record<string, string> = {
      LAND: '#4A8F72',
      AIR: '#5B8DB8',
      CYBER: '#C2974C',
      EW: '#B85656',
    };

    markers.forEach((m) => {
      const el = document.createElement('div');
      el.className = 'flex items-center gap-1.5 px-2 py-1 rounded bg-[#141F30]/95 border text-[11px] font-mono shadow-lg';
      el.style.borderColor = domainColor[m.domain] || '#5B8DB8';
      el.style.color = '#E8EEF7';
      el.innerHTML = `<span style="width:8px;height:8px;border-radius:9999px;background:${domainColor[m.domain] || '#5B8DB8'};display:inline-block;"></span><span>${m.label}</span>`;

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([m.lng, m.lat])
        .addTo(map);
      markerRefs.current.push(marker);
    });
  }, [markers]);

  return (
    <div className="relative w-full h-full min-h-[300px] rounded-lg overflow-hidden border border-slate-800 bg-[#0A1220]">
      <div
        className="absolute inset-0 pointer-events-none opacity-20 z-10"
        style={{
          backgroundImage:
            'linear-gradient(to right, #5B8DB8 1px, transparent 1px), linear-gradient(to bottom, #5B8DB8 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />
      <div ref={containerRef} className="w-full h-full min-h-[300px]" />
      <div className="absolute bottom-2 left-2 z-20 px-2.5 py-1 rounded bg-[#080D16]/85 border border-slate-800 text-[10px] font-mono text-[#8998AC]">
        AO SENTINEL • OFFLINE TACTICAL GRID • WGS84
      </div>
    </div>
  );
};
